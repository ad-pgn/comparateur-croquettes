import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { todayInFrance } from '../../src/calculators/prices.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { PublicProductRepository } from '../../src/repositories/PublicProductRepository.js';
import { PublicReferenceRepository } from '../../src/repositories/PublicReferenceRepository.js';
import { PublicProductService } from '../../src/services/PublicProductService.js';
import { PublicReferenceService } from '../../src/services/PublicReferenceService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Packaging, PriceRecord, Seller, Constituent, SpecificNeed } = models;
const suffix = Date.now();
// A word found only in the products of this test: the database may hold other published products.
const word = `zzfiltre${suffix}`;

const app = createApp({
  config,
  publicProductService: new PublicProductService({
    publicProductRepository: new PublicProductRepository({ models }),
    priceRecordRepository: new PriceRecordRepository({ models }),
  }),
  publicReferenceService: new PublicReferenceService({
    publicReferenceRepository: new PublicReferenceRepository({ models }),
  }),
  logger: { error: vi.fn() },
});

const brands = [];
const lines = {};
let seller;
let needs;
let constituentIds;

/**
 * Product of the test, with its targets, its needs, its constituents and, optionally, a price for 10 kg.
 * Life stages: 1 Chiot, 2 Adulte, 3 Senior. Sizes: 1 Très petit … 5 Géant.
 */
async function createProduct(line, name, values) {
  const { lifeStages = [], bodySizes = [], needIds = [], grainFree = false, amounts = {}, price, status } = values;
  const product = await Product.create({
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    name,
    slug: `${word}-${name.toLowerCase()}`,
    grainFree,
    status: status ?? 'published',
    verificationStatus: 'verified',
  });
  await models.ProductLifeStage.bulkCreate(lifeStages.map((lifeStageId) => ({ productId: product.id, lifeStageId })));
  await models.ProductBodySize.bulkCreate(bodySizes.map((bodySizeId) => ({ productId: product.id, bodySizeId })));
  await models.ProductSpecificNeed.bulkCreate(
    needIds.map((specificNeedId) => ({ productId: product.id, specificNeedId })),
  );
  await models.ProductConstituent.bulkCreate(
    Object.entries(amounts).map(([code, amount]) => ({
      productId: product.id,
      constituentId: constituentIds[code],
      amount,
    })),
  );
  if (price !== undefined) {
    const packaging = await Packaging.create({ productId: product.id, netWeightG: 10000 });
    await PriceRecord.create({
      packagingId: packaging.id,
      sellerId: seller.id,
      price,
      priceType: 'retailer',
      recordedOn: todayInFrance(),
      url: 'https://www.exemple.fr/produit',
    });
  }
  return product;
}

beforeAll(async () => {
  for (const name of ['Alpha', 'Bêta']) {
    const brand = await Brand.create({
      name: `${word} ${name}`,
      slug: `${word}-${name === 'Alpha' ? 'alpha' : 'beta'}`,
    });
    brands.push(brand);
  }
  lines.essentielle = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brands[0].id });
  lines.nature = await ProductLine.create({ name: 'Nature', slug: 'nature', brandId: brands[0].id });
  lines.classique = await ProductLine.create({ name: 'Classique', slug: 'classique', brandId: brands[1].id });
  // A product line whose only product is a draft: never offered as a choice.
  lines.projet = await ProductLine.create({ name: 'Projet', slug: 'projet', brandId: brands[1].id });
  seller = await Seller.create({ name: `Enseigne ${word}` });
  needs = await SpecificNeed.bulkCreate([{ name: `${word} Stérilisé` }, { name: `${word} Digestion` }]);
  constituentIds = Object.fromEntries(
    (await Constituent.findAll({ where: { code: { [Op.in]: ['protein', 'fat'] } } })).map((row) => [row.code, row.id]),
  );

  await createProduct(lines.essentielle, 'Chiot', {
    lifeStages: [1],
    bodySizes: [3, 4],
    amounts: { protein: 32, fat: 20 },
    price: 62.5, // 6.25 €/kg
  });
  await createProduct(lines.essentielle, 'Adulte', {
    lifeStages: [2],
    bodySizes: [4],
    needIds: [needs[0].id],
    amounts: { protein: 26, fat: 15 },
    price: 45, // 4.50 €/kg
  });
  await createProduct(lines.nature, 'Sterilise', {
    lifeStages: [2],
    bodySizes: [2, 3],
    needIds: [needs[0].id, needs[1].id],
    grainFree: true,
    amounts: { protein: 28, fat: 12 },
  });
  await createProduct(lines.classique, 'Senior', {
    lifeStages: [3],
    bodySizes: [1, 2, 3, 4, 5],
    amounts: { protein: 24, fat: 10 },
    price: 55, // 5.50 €/kg
  });
  await createProduct(lines.projet, 'Brouillon', { lifeStages: [2], status: 'draft' });
});

afterAll(async () => {
  const lineIds = Object.values(lines).map((line) => line.id);
  await Product.destroy({ where: { productLineId: { [Op.in]: lineIds } } });
  await ProductLine.destroy({ where: { id: { [Op.in]: lineIds } } });
  await Brand.destroy({ where: { id: { [Op.in]: brands.map((brand) => brand.id) } } });
  await SpecificNeed.destroy({ where: { id: { [Op.in]: needs.map((need) => need.id) } } });
  await seller.destroy();
  await databases.close();
});

/** Names of the products of this test matching the filters, by name. */
async function names(filters) {
  const response = await request(app)
    .get('/api/products')
    .query({ q: word, ...filters });
  expect(response.status).toBe(200);
  expect(response.body.meta.totalItems).toBe(response.body.data.length);
  return response.body.data.map((product) => product.name);
}

describe('Filters of GET /api/products with the MySQL database (US-02)', () => {
  it('filters by brand and by product line', async () => {
    expect(await names({ brand: String(brands[1].id) })).toEqual(['Senior']);
    expect(await names({ brand: `${brands[0].id},${brands[1].id}` })).toEqual([
      'Adulte',
      'Chiot',
      'Senior',
      'Sterilise',
    ]);
    expect(await names({ productLine: String(lines.nature.id) })).toEqual(['Sterilise']);
  });

  it('keeps the products suited to any of the life stages or sizes chosen', async () => {
    expect(await names({ lifeStage: '2' })).toEqual(['Adulte', 'Sterilise']);
    expect(await names({ lifeStage: '1,3' })).toEqual(['Chiot', 'Senior']);
    expect(await names({ bodySize: '5' })).toEqual(['Senior']);
    // Combined filters: all must be met.
    expect(await names({ lifeStage: '2', bodySize: '4' })).toEqual(['Adulte']);
  });

  it('keeps the products meeting all of the needs chosen, and the grain-free ones', async () => {
    expect(await names({ need: String(needs[0].id) })).toEqual(['Adulte', 'Sterilise']);
    expect(await names({ need: `${needs[0].id},${needs[1].id}` })).toEqual(['Sterilise']);
    expect(await names({ grainFree: 'true' })).toEqual(['Sterilise']);
  });

  it('filters by ranges of constituents, bounds included', async () => {
    expect(await names({ range: 'protein:26:30' })).toEqual(['Adulte', 'Sterilise']);
    expect(await names({ range: ['protein:25:', 'fat::15'] })).toEqual(['Adulte', 'Sterilise']);
    expect(await names({ range: 'fat:20:' })).toEqual(['Chiot']);
  });

  it('keeps the products whose lowest current price per kg is at most the value, never those without price', async () => {
    expect(await names({ maxPricePerKg: '5.5' })).toEqual(['Adulte', 'Senior']);
    expect(await names({ maxPricePerKg: '100' })).toEqual(['Adulte', 'Chiot', 'Senior']);
  });

  it('refuses invalid filters', async () => {
    for (const query of [
      { brand: 'abc' },
      { brand: ['1', '2'] },
      { range: 'sugar:1:2' },
      { range: 'protein:30:20' },
      { range: 'protein::' },
      { range: ['protein:1:', 'protein::40'] },
      { maxPricePerKg: '0' },
      { grainFree: 'false' },
    ]) {
      expect((await request(app).get('/api/products').query(query)).status).toBe(400);
    }
  });
});

describe('Choices of the filters with the MySQL database (US-02)', () => {
  it('lists the brands and product lines of published products only', async () => {
    const brandList = (await request(app).get('/api/brands')).body.data;
    expect(brandList).toEqual(
      expect.arrayContaining(brands.map((brand) => ({ id: brand.id, name: brand.name, slug: brand.slug }))),
    );

    const response = await request(app)
      .get('/api/product-lines')
      .query({ brand: `${brands[0].id},${brands[1].id}` });
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { id: lines.essentielle.id, name: 'Essentielle', slug: 'essentielle', brandId: brands[0].id },
      { id: lines.nature.id, name: 'Nature', slug: 'nature', brandId: brands[0].id },
      { id: lines.classique.id, name: 'Classique', slug: 'classique', brandId: brands[1].id },
    ]);
  });

  it('lists the life stages, sizes, needs and constituents, and refuses unknown parameters', async () => {
    expect((await request(app).get('/api/life-stages')).body.data.map((item) => item.name)).toEqual([
      'Chiot',
      'Adulte',
      'Senior',
    ]);
    expect((await request(app).get('/api/body-sizes')).body.data).toHaveLength(5);
    expect((await request(app).get('/api/specific-needs')).body.data).toEqual(
      expect.arrayContaining([{ id: needs[0].id, name: `${word} Stérilisé` }]),
    );
    expect((await request(app).get('/api/constituents')).body.data[0]).toEqual({
      code: 'protein',
      name: 'Protéines brutes',
      unit: '%',
      displayOrder: 1,
    });
    expect((await request(app).get('/api/brands').query({ page: 2 })).status).toBe(400);
  });
});
