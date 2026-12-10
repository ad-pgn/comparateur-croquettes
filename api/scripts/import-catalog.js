import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { z } from 'zod';
import { loadConfig } from '../src/config/index.js';
import { createSequelize } from '../src/database/mysql.js';
import { initModels } from '../src/models/index.js';
import { BrandRepository } from '../src/repositories/BrandRepository.js';
import { CatalogRepository } from '../src/repositories/CatalogRepository.js';
import { PriceRecordRepository } from '../src/repositories/PriceRecordRepository.js';
import { ProductRepository } from '../src/repositories/ProductRepository.js';
import { ReferenceRepository } from '../src/repositories/ReferenceRepository.js';
import { BrandService } from '../src/services/BrandService.js';
import { CatalogImportService } from '../src/services/CatalogImportService.js';
import { PriceRecordService } from '../src/services/PriceRecordService.js';
import { ProductService } from '../src/services/ProductService.js';
import { ReferenceService } from '../src/services/ReferenceService.js';
import { catalogFileSchema } from '../src/validation/catalog.js';

/**
 * Loads the catalogue data files into MySQL (issue #97).
 * Usage, from the api folder:
 *   npm run catalog:import                   imports every file of database/catalog/
 *   npm run catalog:import -- --dry-run      checks everything and shows the result, saves nothing
 *   npm run catalog:import -- --publish      also publishes the products that meet RG-10
 *   npm run catalog:import -- path/to/file.json …   imports these files only
 * The exit code is 1 when a file or a product is in error.
 */

const DEFAULT_DIRECTORY = new URL('../../database/catalog/', import.meta.url);

/** Paths of the files to import: the ones given, or every JSON file of database/catalog/. */
function filesToImport(paths) {
  if (paths.length > 0) {
    return paths.map((path) => resolve(path));
  }
  const directory = fileURLToPath(DEFAULT_DIRECTORY);
  return readdirSync(directory)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((name) => join(directory, name));
}

/** Content of a data file, checked with the catalogue schema; `error` explains why it cannot be imported. */
function readFile(path) {
  let content;
  try {
    content = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return { error: `cannot be read as JSON (${error.message})` };
  }
  const result = catalogFileSchema.safeParse(content);
  return result.success ? { file: result.data } : { error: `is not valid:\n${z.prettifyError(result.error)}` };
}

function comparable(text) {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('fr');
}

function line(result) {
  const prices = `${result.priceRecordsAdded} price record(s) added, ${result.priceRecordsKept} already recorded`;
  const status = result.publicationGaps
    ? `draft, not publishable: ${result.publicationGaps.join(' ')}`
    : (result.status ?? 'draft');
  return `  ${result.outcome.padEnd(7)} ${result.slug} (${prices}; ${status})`;
}

async function main() {
  const { values: flags, positionals } = parseArgs({
    options: { 'dry-run': { type: 'boolean', default: false }, publish: { type: 'boolean', default: false } },
    allowPositionals: true,
  });
  const dryRun = flags['dry-run'];

  const config = loadConfig();
  const sequelize = createSequelize(config.mysql);
  const models = initModels(sequelize);
  const service = new CatalogImportService({
    catalogRepository: new CatalogRepository({ models }),
    referenceService: new ReferenceService({ referenceRepository: new ReferenceRepository({ models }) }),
    brandService: new BrandService({ brandRepository: new BrandRepository({ models }) }),
    productService: new ProductService({ productRepository: new ProductRepository({ models }) }),
    priceRecordService: new PriceRecordService({ priceRecordRepository: new PriceRecordRepository({ models }) }),
  });

  const totals = { created: 0, updated: 0, error: 0, published: 0, priceRecordsAdded: 0, invalidFiles: 0 };
  const createdReferences = new Set();
  if (dryRun) {
    console.log('Dry run: everything is checked, nothing is saved.\n');
  }

  try {
    await sequelize.authenticate();
    for (const path of filesToImport(positionals)) {
      const { file, error } = readFile(path);
      if (error) {
        totals.invalidFiles += 1;
        console.error(`${basename(path)} ${error}\n`);
        continue;
      }
      console.log(`${basename(path)}: ${file.brand.name}, ${file.products.length} product(s)`);
      for (const result of await service.importFile(file, { dryRun, publish: flags.publish })) {
        totals[result.outcome] += 1;
        if (result.outcome === 'error') {
          console.error(`  error   ${result.slug}: ${result.error}`);
          continue;
        }
        console.log(line(result));
        totals.priceRecordsAdded += result.priceRecordsAdded;
        totals.published += result.published ? 1 : 0;
        // Compared as MySQL does: without case or accents.
        result.createdReferences.forEach((item) => createdReferences.add(comparable(item)));
      }
      console.log('');
    }
  } catch (error) {
    console.error(`Import stopped: ${error.message}`);
    process.exitCode = 1;
    return;
  } finally {
    await sequelize.close();
  }

  console.log(dryRun ? 'Summary (dry run: what the import would do, nothing is saved):' : 'Summary:');
  const summary = [
    ['products created', totals.created],
    ['products updated', totals.updated],
    ['products in error', totals.error],
    ['products published by this import', totals.published],
    ['price records added', totals.priceRecordsAdded],
    ['references created (brands, lines, ingredients, additives, sellers)', createdReferences.size],
    ...(totals.invalidFiles > 0 ? [['invalid files', totals.invalidFiles]] : []),
  ];
  for (const [label, count] of summary) {
    console.log(`  ${label}: ${count}`);
  }
  if (totals.error > 0 || totals.invalidFiles > 0) {
    process.exitCode = 1;
  }
}

await main();
