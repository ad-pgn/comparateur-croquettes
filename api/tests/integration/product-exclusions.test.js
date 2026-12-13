import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { PublicProductRepository } from '../../src/repositories/PublicProductRepository.js';
import { PublicReferenceRepository } from '../../src/repositories/PublicReferenceRepository.js';
import { PublicProductService } from '../../src/services/PublicProductService.js';
import { PublicReferenceService } from '../../src/services/PublicReferenceService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Ingredient, Additive, ProductIngredient, ProductAdditive } = models;
const suffix = Date.now();
// A word found only in the items of this test: the database may hold other published products.
const word = `zzexclu${suffix}`;
// EU codes are unique: codes of this test only.
const colourCode = `E${String(suffix).slice(-8)}`;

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

let brand;
let line;
const ingredients = {};
const additives = {};

/** Published product (or draft) with its normalised ingredients and additives. */
async function createProduct(name, { ingredientKeys = [], additiveKeys = [], status = 'published' }) {
  const product = await Product.create({
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    name,
    slug: `${word}-${name.toLowerCase()}`,
    status,
    verificationStatus: 'verified',
  });
  await ProductIngredient.bulkCreate(
    ingredientKeys.map((key, index) => ({
      productId: product.id,
      ingredientId: ingredients[key].id,
      labelOrder: index + 1,
    })),
  );
  await ProductAdditive.bulkCreate(
    additiveKeys.map((key) => ({ productId: product.id, additiveId: additives[key].id })),
  );
}

beforeAll(async () => {
  brand = await Brand.create({ name: `Marque ${word}`, slug: word });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  for (const key of ['Poulet', 'Graisse de poulet', 'Riz', 'Saumon', 'Inutilisé']) {
    ingredients[key] = await Ingredient.create({ name: `${key} ${word}` });
  }
  additives.vitamin = await Additive.create({ name: `Vitamine A ${word}`, category: 'nutritional' });
  additives.colour = await Additive.create({
    name: `Oxyde de fer ${word}`,
    euCode: colourCode,
    category: 'sensory',
    functionalGroup: `colorants ${word}`,
  });
  additives.preservative = await Additive.create({
    name: `Sorbate ${word}`,
    category: 'technological',
    functionalGroup: `conservateurs ${word}`,
  });

  await createProduct('Poulet', { ingredientKeys: ['Poulet', 'Riz'], additiveKeys: ['vitamin'] });
  await createProduct('Saumon', { ingredientKeys: ['Saumon', 'Graisse de poulet'], additiveKeys: ['colour'] });
  await createProduct('Riz', { ingredientKeys: ['Riz'], additiveKeys: ['vitamin', 'preservative'] });
  // A draft: its ingredient is never offered.
  await createProduct('Brouillon', { ingredientKeys: ['Inutilisé'], status: 'draft' });
});

afterAll(async () => {
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await brand.destroy();
  await Ingredient.destroy({ where: { name: { [Op.endsWith]: word } } });
  await Additive.destroy({ where: { name: { [Op.endsWith]: word } } });
  await databases.close();
});

/** Names of the products of this test matching the exclusions. */
async function names(query) {
  const response = await request(app)
    .get('/api/products')
    .query({ q: word, ...query });
  expect(response.status).toBe(200);
  return response.body.data.map((product) => product.name);
}

describe('Exclusions of GET /api/products with the MySQL database (US-03)', () => {
  it('leaves out the products whose normalised composition contains an excluded ingredient', async () => {
    expect(await names({})).toEqual(['Poulet', 'Riz', 'Saumon']);
    expect(await names({ excludeIngredients: String(ingredients.Poulet.id) })).toEqual(['Riz', 'Saumon']);
    // Each ingredient is an item of the list: « Graisse de poulet » is not « Poulet » (RG-14).
    expect(
      await names({ excludeIngredients: `${ingredients.Poulet.id},${ingredients['Graisse de poulet'].id}` }),
    ).toEqual(['Riz']);
  });

  it('leaves out the products containing an excluded additive, or an additive of an excluded group', async () => {
    expect(await names({ excludeAdditives: String(additives.vitamin.id) })).toEqual(['Saumon']);
    expect(await names({ excludeFunctionalGroups: `colorants ${word}` })).toEqual(['Poulet', 'Riz']);
    expect(await names({ excludeFunctionalGroups: `colorants ${word},conservateurs ${word}` })).toEqual(['Poulet']);
  });

  it('refuses invalid exclusions', async () => {
    for (const query of [
      { excludeIngredients: 'poulet' },
      { excludeAdditives: '0' },
      { excludeFunctionalGroups: ' ' },
    ]) {
      expect((await request(app).get('/api/products').query(query)).status).toBe(400);
    }
  });
});

describe('Choices of the exclusions with the MySQL database (US-03)', () => {
  it('finds the ingredients of published products, the names starting with the text first', async () => {
    const response = await request(app)
      .get('/api/ingredients')
      .query({ q: `poulet ${word}` });
    expect(response.status).toBe(200);
    // « Poulet … » starts with the text, « Graisse de poulet … » only contains it.
    expect(response.body.data).toEqual([
      { id: ingredients.Poulet.id, name: `Poulet ${word}` },
      { id: ingredients['Graisse de poulet'].id, name: `Graisse de poulet ${word}` },
    ]);

    const all = (await request(app).get('/api/ingredients').query({ q: word })).body.data.map((item) => item.name);
    expect(all).toEqual([`Graisse de poulet ${word}`, `Poulet ${word}`, `Riz ${word}`, `Saumon ${word}`]);
    expect(all).not.toContain(`Inutilisé ${word}`);
  });

  it('finds the additives by name or EU code, and gives the names of excluded ids', async () => {
    const byCode = (await request(app).get('/api/additives').query({ q: colourCode })).body.data;
    expect(byCode).toEqual([{ id: additives.colour.id, name: `Oxyde de fer ${word}`, euCode: colourCode }]);

    const response = await request(app)
      .get('/api/ingredients')
      .query({ ids: `${ingredients.Riz.id},${ingredients.Poulet.id}` });
    expect(response.body.data).toEqual([
      { id: ingredients.Poulet.id, name: `Poulet ${word}` },
      { id: ingredients.Riz.id, name: `Riz ${word}` },
    ]);
  });

  it('asks for a search of 2 characters or ids, not both', async () => {
    for (const query of [{}, { q: 'p' }, { q: 'poulet', ids: '1' }, { ids: 'abc' }]) {
      expect((await request(app).get('/api/ingredients').query(query)).status).toBe(400);
    }
  });
});
