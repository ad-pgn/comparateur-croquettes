import { Op } from 'sequelize';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { slugify } from '../../../shared/slug.js';
import { BrandRepository } from '../../src/repositories/BrandRepository.js';
import { CatalogRepository } from '../../src/repositories/CatalogRepository.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { ProductRepository } from '../../src/repositories/ProductRepository.js';
import { ReferenceRepository } from '../../src/repositories/ReferenceRepository.js';
import { BrandService } from '../../src/services/BrandService.js';
import { CatalogImportService } from '../../src/services/CatalogImportService.js';
import { PriceRecordService } from '../../src/services/PriceRecordService.js';
import { ProductService } from '../../src/services/ProductService.js';
import { ReferenceService } from '../../src/services/ReferenceService.js';
import { catalogFileSchema } from '../../src/validation/catalog.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { models } = databases;
const { Brand, ProductLine, Product, Packaging, PriceRecord, Ingredient, Additive, Seller } = models;
const suffix = Date.now();
const brandName = `Zz Import ${suffix}`;
const prefix = `Zz Import ${suffix}`;

const service = new CatalogImportService({
  catalogRepository: new CatalogRepository({ models }),
  referenceService: new ReferenceService({ referenceRepository: new ReferenceRepository({ models }) }),
  brandService: new BrandService({ brandRepository: new BrandRepository({ models }) }),
  productService: new ProductService({ productRepository: new ProductRepository({ models }) }),
  priceRecordService: new PriceRecordService({ priceRecordRepository: new PriceRecordRepository({ models }) }),
});

/** A product of a data file, complete and valid, with two package sizes and two price records. */
function product(name, overrides = {}) {
  return {
    slug: slugify(`${brandName} ${name}`),
    productLine: 'Gamme principale',
    name,
    species: 'Chien',
    foodType: 'Croquettes',
    lifeStages: ['Adulte'],
    bodySizes: ['Moyen'],
    specificNeeds: [],
    grainFree: false,
    verificationStatus: 'verified',
    labelComposition: null,
    ingredients: [
      { name: `${prefix} poulet`, percentage: 20, labelWording: 'poulet (20 %)' },
      { name: `${prefix} riz`, percentage: null, labelWording: 'riz' },
    ],
    constituents: [
      { code: 'protein', amount: 26 },
      { code: 'fat', amount: 15 },
      { code: 'fibre', amount: 2.5 },
      { code: 'ash', amount: 7 },
    ],
    additives: [
      {
        name: `${prefix} vitamine A`,
        euCode: null,
        category: 'nutritional',
        functionalGroup: null,
        quantity: 15000,
        unit: 'UI/kg',
      },
    ],
    packagings: [
      { netWeightG: 3000, ean: null },
      { netWeightG: 12000, ean: null },
    ],
    sources: [{ sourceType: 'manufacturer_website', url: 'https://www.exemple.fr/fiche', consultedOn: '2026-12-01' }],
    priceRecords: [
      {
        netWeightG: 3000,
        seller: `${prefix} enseigne`,
        priceType: 'retailer',
        price: 19.99,
        recordedOn: '2026-12-01',
        url: 'https://www.exemple.fr/3-kg',
      },
      {
        netWeightG: 12000,
        seller: `${prefix} enseigne`,
        priceType: 'retailer',
        price: 59.9,
        recordedOn: '2026-12-01',
        url: 'https://www.exemple.fr/12-kg',
      },
    ],
    ...overrides,
  };
}

// The second product refers to a life stage that does not exist, and to an ingredient that only it uses.
const file = catalogFileSchema.parse({
  brand: { name: brandName, websiteUrl: null },
  productLines: ['Gamme principale'],
  products: [
    product('Adulte poulet'),
    product('Ado inconnu', {
      lifeStages: ['Adolescent'],
      ingredients: [{ name: `${prefix} seulement invalide`, percentage: null, labelWording: 'agneau' }],
    }),
    product('Senior non vérifié', { lifeStages: ['Senior'], verificationStatus: 'unverified' }),
  ],
});
const [valid, invalid, unverified] = file.products;

const productIds = async () =>
  (await Product.findAll({ where: { slug: { [Op.like]: `${slugify(brandName)}-%` } } })).map((row) => row.id);

async function counts() {
  const ids = await productIds();
  const packagings = await Packaging.findAll({ where: { productId: ids } });
  return {
    products: ids.length,
    packagings: packagings.length,
    priceRecords: await PriceRecord.count({ where: { packagingId: packagings.map((row) => row.id) } }),
    ingredients: await Ingredient.count({ where: { name: { [Op.like]: `${prefix}%` } } }),
    brands: await Brand.count({ where: { name: brandName } }),
  };
}

beforeAll(async () => {
  await databases.sequelize.authenticate();
});

afterAll(async () => {
  await Product.destroy({ where: { id: await productIds() } });
  const brand = await Brand.findOne({ where: { name: brandName } });
  if (brand) {
    await ProductLine.destroy({ where: { brandId: brand.id } });
    await brand.destroy();
  }
  await Ingredient.destroy({ where: { name: { [Op.like]: `${prefix}%` } } });
  await Additive.destroy({ where: { name: { [Op.like]: `${prefix}%` } } });
  await Seller.destroy({ where: { name: { [Op.like]: `${prefix}%` } } });
  await databases.close();
});

describe('catalogue import (npm run catalog:import)', () => {
  it('checks everything in a dry run and saves nothing', async () => {
    const results = await service.importFile(file, { dryRun: true });

    expect(results.map((result) => result.outcome)).toEqual(['created', 'error', 'created']);
    expect(results[0].createdReferences).toEqual(
      expect.arrayContaining([`brand: ${brandName}`, 'product line: Gamme principale', `seller: ${prefix} enseigne`]),
    );
    expect(await counts()).toEqual({ products: 0, packagings: 0, priceRecords: 0, ingredients: 0, brands: 0 });
  });

  it('creates the products with their parts and price records, and the missing items', async () => {
    const results = await service.importFile(file);

    expect(results[0]).toMatchObject({ slug: valid.slug, outcome: 'created', priceRecordsAdded: 2, status: 'draft' });
    expect(results[2]).toMatchObject({ slug: unverified.slug, outcome: 'created', priceRecordsAdded: 2 });
    expect(await counts()).toEqual({ products: 2, packagings: 4, priceRecords: 4, ingredients: 2, brands: 1 });

    const saved = await Product.findOne({ where: { slug: valid.slug } });
    expect(saved).toMatchObject({ name: 'Adulte poulet', status: 'draft', verificationStatus: 'verified' });
  });

  it('refuses an invalid product with the reason, without blocking the others or leaving partial data', async () => {
    const [result] = (await service.importFile({ ...file, products: [invalid, valid] })).slice(0, 1);

    expect(result).toMatchObject({ slug: invalid.slug, outcome: 'error' });
    expect(result.error).toContain('lifeStages.0: Unknown value: Adolescent.');
    expect(await Product.count({ where: { slug: invalid.slug } })).toBe(0);
    // The ingredient created for this product only was rolled back with it.
    expect(await Ingredient.count({ where: { name: `${prefix} seulement invalide` } })).toBe(0);
  });

  it('updates the products of a second import without duplicating anything', async () => {
    const before = await counts();
    const packagingsBefore = await Packaging.findAll({
      where: { productId: await productIds() },
      order: [['id', 'ASC']],
    });

    const results = await service.importFile(file);

    expect(results.filter((result) => result.outcome !== 'error').map((result) => result.outcome)).toEqual([
      'updated',
      'updated',
    ]);
    expect(results[0]).toMatchObject({ priceRecordsAdded: 0, priceRecordsKept: 2, createdReferences: [] });
    expect(await counts()).toEqual(before);
    // Package sizes are kept (same ids), so their price records are kept too.
    const packagingsAfter = await Packaging.findAll({
      where: { productId: await productIds() },
      order: [['id', 'ASC']],
    });
    expect(packagingsAfter.map((row) => row.id)).toEqual(packagingsBefore.map((row) => row.id));
  });

  it('records a new price of a later date, and publishes only the products that meet RG-10', async () => {
    const later = {
      ...valid,
      priceRecords: [...valid.priceRecords, { ...valid.priceRecords[0], price: 18.99, recordedOn: '2026-12-08' }],
    };

    const [published, draft] = await service.importFile({ ...file, products: [later, unverified] }, { publish: true });

    expect(published).toMatchObject({
      priceRecordsAdded: 1,
      priceRecordsKept: 2,
      status: 'published',
      published: true,
    });
    expect(draft.status).toBe('draft');
    expect(draft.publicationGaps).toEqual(['The data must be verified.']);
    expect(await Product.findOne({ where: { slug: valid.slug } })).toMatchObject({ status: 'published' });
  });
});
