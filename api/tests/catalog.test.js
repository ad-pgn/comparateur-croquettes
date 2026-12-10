import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { slugify } from '../../shared/slug.js';
import { catalogFileSchema } from '../src/validation/catalog.js';

/**
 * The catalogue data files (`database/catalog/`, issue #96) are checked with the schema the import script uses
 * (#97), so that an error is found here, in CI, rather than during the import.
 */

const catalogDirectory = new URL('../../database/catalog/', import.meta.url);
const files = readdirSync(catalogDirectory)
  .filter((name) => name.endsWith('.json'))
  .sort();
const catalogue = files.map((name) => ({
  name,
  content: JSON.parse(readFileSync(new URL(name, catalogDirectory), 'utf8')),
}));

// Values of the reference lists created with the database (species, food types, life stages, sizes, needs,
// constituent codes, sellers): every name used by the files must be one of them.
const referenceData = readFileSync(new URL('../../database/init/02-reference-data.sql', import.meta.url), 'utf8');
const referenceValues = new Set([...referenceData.matchAll(/'([^']+)'/g)].map((match) => match[1]));

const products = catalogue.flatMap(({ content }) => content.products ?? []);

describe('catalogue data files (database/catalog/)', () => {
  it('contains the 61 products of the 11 brands of docs/selection-produits.md', () => {
    expect(files).toHaveLength(11);
    expect(products).toHaveLength(61);
  });

  it.each(files)('%s is valid against the catalogue schema', (name) => {
    const { content } = catalogue.find((file) => file.name === name);
    const result = catalogFileSchema.safeParse(content);
    expect(result.success, result.success ? '' : z.prettifyError(result.error)).toBe(true);
  });

  it('gives each brand a single file, and each product a unique URL-friendly name made from its brand and name', () => {
    const brands = catalogue.map(({ content }) => content.brand.name);
    expect(new Set(brands).size).toBe(brands.length);
    for (const { content } of catalogue) {
      for (const product of content.products) {
        expect(product.slug).toBe(slugify(`${content.brand.name} ${product.name}`));
      }
    }
    const slugs = products.map((product) => product.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('only uses the reference values of database/init/02-reference-data.sql', () => {
    const used = new Set(
      products.flatMap((product) => [
        product.species,
        product.foodType,
        ...product.lifeStages,
        ...product.bodySizes,
        ...product.specificNeeds,
        ...product.constituents.map((constituent) => constituent.code),
        ...product.priceRecords.map((record) => record.seller),
      ]),
    );
    expect([...used].filter((value) => !referenceValues.has(value))).toEqual([]);
  });

  it('keeps the address of each source and price record without tracking parameters', () => {
    const addresses = products.flatMap((product) => [
      ...product.sources.map((source) => source.url),
      ...product.priceRecords.map((record) => record.url),
    ]);
    expect(addresses.filter((address) => address.includes('?'))).toEqual([]);
  });
});
