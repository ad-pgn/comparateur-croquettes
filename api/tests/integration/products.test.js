import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { ProductRepository } from '../../src/repositories/ProductRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { ProductService } from '../../src/services/ProductService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Ingredient, Additive, Constituent, Seller, PriceRecord, Packaging } = models;
const { ProductIngredient } = models;
const suffix = Date.now();
const adminEmail = `admin-product-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `Zz Produit ${suffix}`;

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  productService: new ProductService({ productRepository: new ProductRepository({ models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let admin;
let brand;
let line;
let ingredients;
let additive;
let protein;
let fat;

/** Barcodes with a valid check digit, unique to this run (the 12 first digits come from the time). */
function barcode(offset) {
  const body = String(suffix + offset)
    .padStart(12, '0')
    .slice(-12);
  const sum = [...body].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

/** A complete product, as the form sends it. */
function completeProduct(overrides = {}) {
  return {
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    name: `${prefix} Adulte`,
    labelComposition: 'volaille déshydratée, riz, maïs',
    grainFree: false,
    lifeStageIds: [2],
    bodySizeIds: [4, 5],
    ingredients: [
      { ingredientId: ingredients[0].id, percentage: 26, labelWording: 'volaille déshydratée' },
      { ingredientId: ingredients[1].id },
      { ingredientId: ingredients[2].id },
    ],
    constituents: [
      { constituentId: fat.id, amount: 17 },
      { constituentId: protein.id, amount: 26.5 },
    ],
    additives: [{ additiveId: additive.id, quantity: 15800, unit: 'UI/kg' }],
    packagings: [
      { netWeightG: 15000, ean: barcode(1) },
      { netWeightG: 4000, ean: barcode(2) },
    ],
    sources: [{ sourceType: 'manufacturer_website', url: 'https://www.exemple.fr/adulte', consultedOn: '2026-10-17' }],
    ...overrides,
  };
}

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
  brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-produit-${suffix}-marque` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  ingredients = await Ingredient.bulkCreate(['Volaille', 'Riz', 'Maïs'].map((name) => ({ name: `${prefix} ${name}` })));
  additive = await Additive.create({ name: `${prefix} Vitamine A`, category: 'nutritional' });
  protein = await Constituent.findOne({ where: { code: 'protein' } });
  fat = await Constituent.findOne({ where: { code: 'fat' } });
});

afterAll(async () => {
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await brand.destroy();
  await Ingredient.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await additive.destroy();
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

describe('Complete products with the MySQL database (US-17)', () => {
  let created;

  it('gives the choices of the form', async () => {
    const response = await admin.get('/api/admin/products/form-options');

    const options = response.body.data;
    expect(options.brands.find((item) => item.id === brand.id).productLines).toEqual([
      { id: line.id, name: 'Essentielle' },
    ]);
    expect(options.constituents.slice(0, 2).map((item) => item.code)).toEqual(['protein', 'fat']);
    expect(options.lifeStages.map((item) => item.name)).toEqual(['Chiot', 'Adulte', 'Senior']);
  });

  it('creates a complete product as a draft, with its slug, and reads it back whole', async () => {
    const response = await admin.post('/api/admin/products').set(ORIGIN).send(completeProduct());
    created = response.body.data;

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe(`/api/admin/products/${created.id}`);
    expect(created).toMatchObject({
      name: `${prefix} Adulte`,
      slug: `zz-produit-${suffix}-marque-zz-produit-${suffix}-adulte`,
      status: 'draft',
      verificationStatus: 'unverified',
      version: 0,
      brand: { id: brand.id, name: `${prefix} Marque` },
      productLine: { id: line.id, name: 'Essentielle' },
      lifeStageIds: [2],
      bodySizeIds: [4, 5],
    });
    expect(created.ingredients.map((item) => [item.ingredientId, item.percentage])).toEqual([
      [ingredients[0].id, 26],
      [ingredients[1].id, null],
      [ingredients[2].id, null],
    ]);
    // Constituents in their display order, whatever the order of the form.
    expect(created.constituents.map((item) => [item.code, item.amount])).toEqual([
      ['protein', 26.5],
      ['fat', 17],
    ]);
    expect(created.packagings.map((item) => item.netWeightG)).toEqual([4000, 15000]);
    expect(created.sources[0]).toMatchObject({ sourceType: 'manufacturer_website', consultedOn: '2026-10-17' });
  });

  it('refuses a product that refers to a missing ingredient, with the path of the field', async () => {
    const product = completeProduct({ name: `${prefix} Inconnu`, ingredients: [{ ingredientId: 999999 }] });

    const response = await admin.post('/api/admin/products').set(ORIGIN).send(product);

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'ingredients.0.ingredientId', message: 'Unknown item.' }]);
  });

  it('saves nothing when one part fails: the transaction is rolled back', async () => {
    // Same barcode as a package size of the first product: refused by the unique key, after the product row and
    // its ingredients were already written in the transaction.
    const product = completeProduct({
      name: `${prefix} Doublon`,
      slug: `zz-doublon-${suffix}`,
      packagings: [{ netWeightG: 2000, ean: barcode(1) }],
    });

    const response = await admin.post('/api/admin/products').set(ORIGIN).send(product);

    expect(response.status).toBe(409);
    expect(response.body.errors).toEqual([{ field: 'packagings.0.ean', message: 'Already used.' }]);
    expect(await Product.findOne({ where: { slug: `zz-doublon-${suffix}` } })).toBeNull();
    expect(await ProductIngredient.count({ where: { ingredientId: ingredients[0].id } })).toBe(1);
  });

  it('replaces the product, keeps the price records of a kept package size, and increases the version', async () => {
    const seller = await Seller.findOne();
    const kept = created.packagings.find((item) => item.netWeightG === 15000);
    await PriceRecord.create({
      price: 68.99,
      priceType: 'retailer',
      recordedOn: '2026-10-17',
      url: 'https://www.exemple.fr/prix',
      packagingId: kept.id,
      sellerId: seller.id,
    });

    const response = await admin
      .put(`/api/admin/products/${created.id}`)
      .set(ORIGIN)
      .send(
        completeProduct({
          version: 0,
          slug: created.slug,
          name: `${prefix} Adulte`,
          verificationStatus: 'verified',
          ingredients: [{ ingredientId: ingredients[2].id }, { ingredientId: ingredients[0].id }],
          packagings: [
            { id: kept.id, netWeightG: 15000, ean: barcode(1) },
            { netWeightG: 12000, ean: null },
          ],
        }),
      );

    expect(response.status).toBe(200);
    expect(response.body.data.version).toBe(1);
    expect(response.body.data.verificationStatus).toBe('verified');
    expect(response.body.data.ingredients.map((item) => item.ingredientId)).toEqual([
      ingredients[2].id,
      ingredients[0].id,
    ]);
    expect(response.body.data.packagings.map((item) => item.netWeightG)).toEqual([12000, 15000]);
    expect(await PriceRecord.count({ where: { packagingId: kept.id } })).toBe(1);
    // The 4 kg package size, no longer in the form, is deleted.
    expect(await Packaging.count({ where: { productId: created.id, netWeightG: 4000 } })).toBe(0);
  });

  it('refuses an update based on an old version (RG-18), without changing anything', async () => {
    const response = await admin
      .put(`/api/admin/products/${created.id}`)
      .set(ORIGIN)
      .send(completeProduct({ version: 0, slug: created.slug, name: `${prefix} Écrasé` }));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('VERSION_CONFLICT');
    expect((await Product.findByPk(created.id)).name).toBe(`${prefix} Adulte`);
  });

  it('lets only one of two simultaneous updates of the same version through', async () => {
    const save = (name) =>
      admin
        .put(`/api/admin/products/${created.id}`)
        .set(ORIGIN)
        .send(completeProduct({ version: 1, slug: created.slug, name, packagings: [] }));

    const statuses = (await Promise.all([save(`${prefix} Premier`), save(`${prefix} Second`)])).map(
      (response) => response.status,
    );

    expect(statuses.sort()).toEqual([200, 409]);
    expect((await Product.findByPk(created.id)).version).toBe(2);
  });

  it('refuses a package size of another product, and answers 404 for an unknown product', async () => {
    const other = await Packaging.create({ productId: created.id, netWeightG: 1000 });
    const second = await admin
      .post('/api/admin/products')
      .set(ORIGIN)
      .send(completeProduct({ name: `${prefix} Senior`, packagings: [] }));

    const stolen = await admin
      .put(`/api/admin/products/${second.body.data.id}`)
      .set(ORIGIN)
      .send(
        completeProduct({ version: 0, name: `${prefix} Senior`, packagings: [{ id: other.id, netWeightG: 1000 }] }),
      );
    const missing = await admin
      .put('/api/admin/products/999999')
      .set(ORIGIN)
      .send(completeProduct({ version: 0 }));

    expect(stolen.status).toBe(400);
    expect(stolen.body.errors).toEqual([{ field: 'packagings.0.id', message: 'Unknown package size.' }]);
    expect(missing.status).toBe(404);
    expect((await admin.get('/api/admin/products/999999')).status).toBe(404);
  });

  it('lists the products of a brand, whatever their status, with their brand and product line', async () => {
    const response = await admin.get(`/api/admin/products?brand=${brand.id}&sort=name`);

    expect(response.body.meta.totalItems).toBe(2);
    expect(response.body.data[0]).toMatchObject({
      status: 'draft',
      brand: { id: brand.id, name: `${prefix} Marque` },
      productLine: { id: line.id, name: 'Essentielle' },
    });
  });
});
