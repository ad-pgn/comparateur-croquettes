import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { todayInFrance } from '../../src/calculators/prices.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { PublicProductRepository } from '../../src/repositories/PublicProductRepository.js';
import { PublicProductService } from '../../src/services/PublicProductService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Packaging, PriceRecord, Seller, Constituent, Additive, Ingredient } = models;
const suffix = Date.now();
const prefix = `Zz Compare ${suffix}`;

const app = createApp({
  config,
  publicProductService: new PublicProductService({
    publicProductRepository: new PublicProductRepository({ models }),
    priceRecordRepository: new PriceRecordRepository({ models }),
  }),
  logger: { error: vi.fn() },
});

let line;
let first;
let second;
let draft;

beforeAll(async () => {
  const brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-compare-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  const seller = await Seller.create({ name: `${prefix} Enseigne` });
  const base = { productLineId: line.id, speciesId: 1, foodTypeId: 1, verificationStatus: 'verified' };
  const create = (name, status) => Product.create({ ...base, name, slug: `zz-compare-${suffix}-${name}`, status });
  [first, second, draft] = await Promise.all([
    create('premier', 'published'),
    create('second', 'published'),
    create('brouillon', 'draft'),
  ]);

  const [protein, moisture] = await Promise.all(
    ['protein', 'moisture'].map((code) => Constituent.findOne({ where: { code } })),
  );
  await models.ProductConstituent.bulkCreate([
    { productId: first.id, constituentId: protein.id, amount: 26 },
    { productId: first.id, constituentId: moisture.id, amount: 8 },
    { productId: second.id, constituentId: protein.id, amount: 30 },
  ]);
  const preservative = await Additive.create({
    name: `${prefix} Sorbate`,
    category: 'technological',
    functionalGroup: 'conservateurs',
  });
  await models.ProductAdditive.create({ productId: second.id, additiveId: preservative.id });
  const ingredients = await Ingredient.bulkCreate(
    ['Poulet', 'Riz', 'Maïs', 'Pois'].map((name) => ({ name: `${prefix} ${name}` })),
  );
  await models.ProductIngredient.bulkCreate(
    ingredients.map((ingredient, index) => ({
      productId: first.id,
      ingredientId: ingredient.id,
      labelOrder: index + 1,
    })),
  );

  const [bagOfFirst, bagOfSecond] = await Packaging.bulkCreate([
    { productId: first.id, netWeightG: 15000 },
    { productId: second.id, netWeightG: 3000 },
  ]);
  const price = (packaging, value) => ({
    packagingId: packaging.id,
    sellerId: seller.id,
    price: value,
    priceType: 'retailer',
    recordedOn: todayInFrance(),
    url: 'https://www.exemple.fr/produit',
  });
  await PriceRecord.bulkCreate([price(bagOfFirst, 68.99), price(bagOfSecond, 21.99)]);
});

afterAll(async () => {
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { name: `${prefix} Marque` } });
  await Seller.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await Additive.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await Ingredient.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await databases.close();
});

describe('GET /api/products/compare with the MySQL database (US-07, US-08)', () => {
  it('puts the published products side by side, in the order asked, with the marks of each row', async () => {
    const response = await request(app).get(`/api/products/compare?ids=${second.id},${draft.id},${first.id}`);
    const { products, constituents, unavailableIds } = response.body.data;

    expect(response.status).toBe(200);
    expect(products.map((product) => product.name)).toEqual(['second', 'premier']);
    // The draft is not shown, and not an error either.
    expect(unavailableIds).toEqual([draft.id]);
    expect(constituents.map((row) => row.code)).toEqual(['protein', 'moisture']);
    expect(products[0]).toMatchObject({
      hasPreservatives: true,
      firstIngredients: [],
      // Moisture not declared: no value on dry matter (RG-07).
      constituents: { protein: { amount: 30, mark: 'highest', dryMatter: null } },
      bestPrice: { pricePerKg: 7.33, netWeightG: 3000, mark: 'highest', seller: { name: `${prefix} Enseigne` } },
    });
    expect(products[1]).toMatchObject({
      hasPreservatives: false,
      firstIngredients: [`${prefix} Poulet`, `${prefix} Riz`, `${prefix} Maïs`],
      // Only one product declares the moisture: no mark.
      constituents: {
        protein: { amount: 26, mark: 'lowest', dryMatter: { amount: 28.26, mark: null } },
        moisture: { amount: 8, mark: null, dryMatter: null },
      },
      bestPrice: { pricePerKg: 4.6, mark: 'lowest' },
    });
  });

  it('refuses fewer than 2 or more than 4 products, and the same product twice', async () => {
    for (const ids of [`${first.id}`, `${first.id},${first.id}`, '1,2,3,4,5']) {
      const response = await request(app).get(`/api/products/compare?ids=${ids}`);
      expect(response.status).toBe(400);
      expect(response.body.errors[0].field).toBe('ids');
    }
  });
});
