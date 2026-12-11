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
const { Brand, ProductLine, Product, Packaging, PriceRecord, Seller, Constituent, ProductConstituent } = models;
const suffix = Date.now();
// A word found only in the products of this test: the database may hold other published products.
const word = `zzrecherche${suffix}`;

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

let brand;
let seller;

/** Published product of the test brand, with its protein and, optionally, one price for one package size. */
async function createProduct(line, name, { protein, price, netWeightG = 10000, status = 'published' }) {
  const product = await Product.create({
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    name,
    slug: `${word}-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    status,
    verificationStatus: 'verified',
  });
  const proteinId = (await Constituent.findOne({ where: { code: 'protein' } })).id;
  await ProductConstituent.create({ productId: product.id, constituentId: proteinId, amount: protein });
  if (price !== undefined) {
    const packaging = await Packaging.create({ productId: product.id, netWeightG });
    await PriceRecord.create({
      packagingId: packaging.id,
      sellerId: seller.id,
      price,
      priceType: 'retailer',
      recordedOn: daysAgo(5),
      url: 'https://www.exemple.fr/produit',
    });
  }
  return product;
}

beforeAll(async () => {
  brand = await Brand.create({ name: `Marque Écureuil ${word}`, slug: word });
  const line = await ProductLine.create({ name: 'Croissance', slug: 'croissance', brandId: brand.id });
  const other = await ProductLine.create({ name: 'Senior 100%', slug: 'senior-100', brandId: brand.id });
  seller = await Seller.create({ name: `Enseigne ${word}` });
  await createProduct(line, 'Chiot moyen', { protein: 32, price: 62.5 }); // 6.25 €/kg
  await createProduct(line, 'Adulte grand', { protein: 26, price: 45 }); // 4.50 €/kg
  await createProduct(line, 'Adulte léger', { protein: 28 }); // no price
  await createProduct(other, 'Senior', { protein: 24, price: 55 }); // 5.50 €/kg
  await createProduct(line, 'Adulte brouillon', { protein: 40, price: 10, status: 'draft' });
});

afterAll(async () => {
  const lines = await ProductLine.findAll({ where: { brandId: brand.id } });
  await Product.destroy({ where: { productLineId: { [Op.in]: lines.map((line) => line.id) } } });
  await ProductLine.destroy({ where: { brandId: brand.id } });
  await brand.destroy();
  await seller.destroy();
  await databases.close();
});

/** Names of the products found, in order. */
async function search(query) {
  const response = await request(app).get('/api/products').query(query);
  expect(response.status).toBe(200);
  return { names: response.body.data.map((product) => product.name), body: response.body };
}

describe('GET /api/products with the MySQL database (US-01, US-04)', () => {
  it('finds the published products by name, product line or brand, ignoring case and accents', async () => {
    expect((await search({ q: word })).names).toEqual(['Adulte grand', 'Adulte léger', 'Chiot moyen', 'Senior']);
    // Every word must be found, in any of the three names: « ecureuil » matches the brand « Écureuil ».
    expect((await search({ q: `ECUREUIL ${word} adulte` })).names).toEqual(['Adulte grand', 'Adulte léger']);
    expect((await search({ q: `${word} croissance chiot` })).names).toEqual(['Chiot moyen']);
    // `%` is a character like any other, not a wildcard of `LIKE`.
    expect((await search({ q: `${word} 100%` })).names).toEqual(['Senior']);
    expect((await search({ q: `${word} 10%` })).names).toEqual([]);
  });

  it('never shows a draft, and answers an empty page when nothing matches', async () => {
    expect((await search({ q: `${word} brouillon` })).body).toEqual({
      data: [],
      meta: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 },
    });
  });

  it('sorts by price per kg in both directions, the products without price last (US-04)', async () => {
    expect((await search({ q: word, sort: 'pricePerKg' })).names).toEqual([
      'Adulte grand',
      'Senior',
      'Chiot moyen',
      'Adulte léger',
    ]);
    expect((await search({ q: word, sort: '-pricePerKg' })).names).toEqual([
      'Chiot moyen',
      'Senior',
      'Adulte grand',
      'Adulte léger',
    ]);
  });

  it('sorts by protein, and gives each card its cheapest current price', async () => {
    const { names, body } = await search({ q: word, sort: '-protein' });
    expect(names).toEqual(['Chiot moyen', 'Adulte léger', 'Adulte grand', 'Senior']);
    expect(body.data[0]).toMatchObject({
      brand: { name: `Marque Écureuil ${word}` },
      productLine: { name: 'Croissance' },
      bestPrice: { pricePerKg: 6.25, price: 62.5, netWeightG: 10000, seller: { name: `Enseigne ${word}` } },
    });
    expect(body.data[1].bestPrice).toBeNull();
  });

  it('paginates, and refuses a search of 1 character or an unknown sort', async () => {
    const { names, body } = await search({ q: word, pageSize: 3, page: 2 });
    expect(names).toEqual(['Senior']);
    expect(body.meta).toEqual({ page: 2, pageSize: 3, totalItems: 4, totalPages: 2 });

    for (const query of [{ q: 'a' }, { sort: 'price' }, { pageSize: 51 }]) {
      expect((await request(app).get('/api/products').query(query)).status).toBe(400);
    }
  });
});
