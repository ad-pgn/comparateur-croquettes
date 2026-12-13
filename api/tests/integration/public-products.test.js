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
const { Brand, ProductLine, Product, Packaging, PriceRecord, Seller, DataSource, Ingredient, Additive, Constituent } =
  models;
const suffix = Date.now();
const prefix = `Zz Public ${suffix}`;

const app = createApp({
  config,
  publicProductService: new PublicProductService({
    publicProductRepository: new PublicProductRepository({ models }),
    priceRecordRepository: new PriceRecordRepository({ models }),
  }),
  logger: { error: vi.fn() },
});

/** Date `YYYY-MM-DD` some days before today (in France). */
function daysAgo(days) {
  const date = new Date(`${todayInFrance()}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

let line;
let published;
let seller;
let otherSeller;

beforeAll(async () => {
  const brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-public-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  seller = await Seller.create({ name: `${prefix} Enseigne`, websiteUrl: 'https://www.exemple.fr' });
  otherSeller = await Seller.create({ name: `${prefix} Autre enseigne` });
  const base = { productLineId: line.id, speciesId: 1, foodTypeId: 1, verificationStatus: 'verified' };
  published = await Product.create({
    ...base,
    name: 'Adulte',
    slug: `zz-public-${suffix}-adulte`,
    status: 'published',
  });
  await Product.create({ ...base, name: 'Brouillon', slug: `zz-public-${suffix}-brouillon` });
  await Product.create({ ...base, name: 'Archivé', slug: `zz-public-${suffix}-archive`, status: 'archived' });

  const [volaille, riz] = await Ingredient.bulkCreate(
    ['Volaille', 'Riz'].map((name) => ({ name: `${prefix} ${name}` })),
  );
  const additive = await Additive.create({ name: `${prefix} Vitamine A`, category: 'nutritional' });
  const protein = await Constituent.findOne({ where: { code: 'protein' } });
  const fat = await Constituent.findOne({ where: { code: 'fat' } });
  await models.ProductIngredient.bulkCreate([
    { productId: published.id, ingredientId: riz.id, labelOrder: 2, labelWording: 'riz' },
    {
      productId: published.id,
      ingredientId: volaille.id,
      labelOrder: 1,
      percentage: 26,
      labelWording: 'volaille (26 %)',
    },
  ]);
  await models.ProductConstituent.bulkCreate([
    { productId: published.id, constituentId: fat.id, amount: 17 },
    { productId: published.id, constituentId: protein.id, amount: 26.5 },
  ]);
  await models.ProductAdditive.create({
    productId: published.id,
    additiveId: additive.id,
    quantity: 15800,
    unit: 'UI/kg',
  });
  await models.ProductLifeStage.create({ productId: published.id, lifeStageId: 2 });
  await DataSource.create({
    productId: published.id,
    sourceType: 'open_pet_food_facts',
    url: 'https://world.openpetfoodfacts.org/product/3182550846127',
    consultedOn: daysAgo(3),
    externalId: '3182550846127',
  });

  const [small, large] = await Packaging.bulkCreate([
    { productId: published.id, netWeightG: 15000 },
    { productId: published.id, netWeightG: 4000 },
  ]).then((rows) => [...rows].sort((a, b) => a.netWeightG - b.netWeightG));
  const price = (packaging, chosenSeller, value, days) => ({
    packagingId: packaging.id,
    sellerId: chosenSeller.id,
    price: value,
    priceType: 'retailer',
    recordedOn: daysAgo(days),
    url: 'https://www.exemple.fr/produit',
  });
  await PriceRecord.bulkCreate([
    price(small, seller, 28.49, 2),
    // History of the same package size and seller: only the newest is shown.
    price(large, seller, 64.99, 200),
    price(large, seller, 68.99, 120),
    price(large, otherSeller, 66.99, 1),
  ]);
});

afterAll(async () => {
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { name: `${prefix} Marque` } });
  await Seller.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await Ingredient.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await Additive.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await databases.close();
});

describe('GET /api/products/{slug} with the MySQL database (US-05, US-C3)', () => {
  it('shows a published product with its targets, composition, constituents, additives and sources', async () => {
    const response = await request(app).get(`/api/products/zz-public-${suffix}-adulte`);
    const product = response.body.data;

    expect(response.status).toBe(200);
    expect(product).toMatchObject({
      id: published.id,
      name: 'Adulte',
      verificationStatus: 'verified',
      brand: { name: `${prefix} Marque`, slug: `zz-public-${suffix}` },
      productLine: { name: 'Essentielle', slug: 'essentielle' },
      species: 'Chien',
      foodType: 'Croquettes',
      lifeStages: ['Adulte'],
      bodySizes: [],
      ingredients: [
        { name: `${prefix} Volaille`, percentage: 26, labelWording: 'volaille (26 %)' },
        { name: `${prefix} Riz`, percentage: null, labelWording: 'riz' },
      ],
      additives: [{ name: `${prefix} Vitamine A`, category: 'nutritional', quantity: 15800, unit: 'UI/kg' }],
      sources: [{ sourceType: 'open_pet_food_facts', externalId: '3182550846127' }],
    });
    // Constituents in their display order; no moisture declared, so no value on dry matter (RG-07).
    expect(product.constituents.map((item) => [item.code, item.amount, item.dryMatterAmount])).toEqual([
      ['protein', 26.5, null],
      ['fat', 17, null],
    ]);
    expect(product).not.toHaveProperty('status');
    expect(product).not.toHaveProperty('version');
  });

  it('shows the current price of each package size at each seller, with its price per kg and its age', async () => {
    const response = await request(app).get(`/api/products/zz-public-${suffix}-adulte`);

    const rows = response.body.data.packagings.map(({ netWeightG, prices }) => [
      netWeightG,
      prices.map((item) => [item.seller.name, item.price, item.pricePerKg, item.isOutdated]),
    ]);
    expect(rows).toEqual([
      [4000, [[`${prefix} Enseigne`, 28.49, 7.12, false]]],
      [
        15000,
        [
          [`${prefix} Autre enseigne`, 66.99, 4.47, false],
          [`${prefix} Enseigne`, 68.99, 4.6, true],
        ],
      ],
    ]);
  });

  it('gives each package size its whole price history, oldest first (US-C3)', async () => {
    const response = await request(app).get(`/api/products/zz-public-${suffix}-adulte`);

    const rows = response.body.data.packagings.map(({ netWeightG, history }) => [
      netWeightG,
      history.map((item) => [item.recordedOn, item.seller.name, item.price, item.pricePerKg]),
    ]);
    expect(rows).toEqual([
      [4000, [[daysAgo(2), `${prefix} Enseigne`, 28.49, 7.12]]],
      [
        15000,
        [
          [daysAgo(200), `${prefix} Enseigne`, 64.99, 4.33],
          [daysAgo(120), `${prefix} Enseigne`, 68.99, 4.6],
          [daysAgo(1), `${prefix} Autre enseigne`, 66.99, 4.47],
        ],
      ],
    ]);
    expect(response.body.data.packagings[1].history[0]).toEqual({
      recordedOn: daysAgo(200),
      seller: { id: seller.id, name: `${prefix} Enseigne` },
      price: 64.99,
      priceType: 'retailer',
      pricePerKg: 4.33,
    });
  });

  it('answers 404 for a draft, an archived product, an unknown or a malformed slug', async () => {
    for (const slug of ['brouillon', 'archive', 'inconnu']) {
      const response = await request(app).get(`/api/products/zz-public-${suffix}-${slug}`);
      expect(response.status).toBe(404);
    }
    expect((await request(app).get('/api/products/Maxi%20Adult')).status).toBe(404);
  });
});
