import { readFileSync } from 'node:fs';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { OpenPetFoodFactsClient } from '../../src/clients/OpenPetFoodFactsClient.js';
import { IMPORT_COLLECTION, ImportRepository } from '../../src/repositories/ImportRepository.js';
import { ProductRepository } from '../../src/repositories/ProductRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { ImportService } from '../../src/services/ImportService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { ProductService } from '../../src/services/ProductService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models, mongoDb } = databases;
const { Brand, ProductLine, Product, Packaging } = models;
const imports = mongoDb.collection(IMPORT_COLLECTION);
const suffix = Date.now();
const adminEmail = `admin-import-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `Zz Import ${suffix}`;

/** Barcode of `body` completed with its check digit. */
function gtin(body) {
  const sum = [...body].reverse().reduce((total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 3 : 1), 0);
  return `${body}${(10 - (sum % 10)) % 10}`;
}

/** Barcodes unique to this run. */
const digits = String(suffix).slice(-10);
const IMPORTED = gtin(`20${digits}`);
const DISCARDED = gtin(`21${digits}`);
const UPC = gtin(`2${digits}`); // 12 digits: the same product as `0${UPC}` (EAN-13).
const UNKNOWN = '3999999999990';
const OTHER_TYPE = '3017620422003';
const BARCODES = [IMPORTED, DISCARDED, UPC, `0${UPC}`, UNKNOWN, OTHER_TYPE];

function fixture(name) {
  return JSON.parse(readFileSync(new URL(`../fixtures/opff/${name}.json`, import.meta.url), 'utf8'));
}

/** Recorded response of the Ultima dry food, given the barcode and the brand of this run. */
function petFood(code) {
  const response = fixture('petfood-ultima-3700260215691');
  return { ...response, code, product: { ...response.product, code, brands: `${prefix} Marque` } };
}

/** Open Pet Food Facts replaced by recorded responses: the API is never called. */
const answers = {
  [IMPORTED]: [200, petFood(IMPORTED)],
  [DISCARDED]: [200, petFood(DISCARDED)],
  [UNKNOWN]: [404, fixture('not-found-3999999999990')],
  [OTHER_TYPE]: [404, fixture('other-product-type-3017620422003')],
};
const fetch = vi.fn(async (url) => {
  const [status, body] = answers[url.split('/').pop()];
  return new Response(JSON.stringify(body), { status });
});

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const productRepository = new ProductRepository({ models });
const productService = new ProductService({ productRepository });
const app = createApp({
  config,
  authService,
  productService,
  importService: new ImportService({
    importRepository: new ImportRepository({ db: mongoDb }),
    openPetFoodFactsClient: new OpenPetFoodFactsClient({ fetch }),
    productRepository,
    productService,
  }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let admin;
let brand;
let line;

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
  brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-import-${suffix}-marque` });
  line = await ProductLine.create({ name: 'Spécial', slug: 'special', brandId: brand.id });
});

afterAll(async () => {
  await imports.deleteMany({ barcode: { $in: BARCODES } });
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await brand.destroy();
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

describe('Import from Open Pet Food Facts with MySQL and MongoDB (US-20)', () => {
  let imported;

  it('stores the raw response and returns a proposal for the product form', async () => {
    const response = await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode: IMPORTED });
    imported = response.body.data;

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe(`/api/admin/imports/${imported.id}`);
    expect(imported).toMatchObject({ barcode: IMPORTED, apiVersion: 'v3.5', status: 'pending', productId: null });
    expect(imported.proposal).toMatchObject({
      brandId: brand.id,
      productLineId: null,
      name: 'Aliment pour chien Ultima Spécial Mini Senior (1-10kg)',
      packagings: [{ netWeightG: null, ean: IMPORTED }],
      verificationStatus: 'unverified',
    });
    expect(imported.proposal.speciesId).toEqual(expect.any(Number));
    expect(imported.proposal.foodTypeId).toEqual(expect.any(Number));

    const stored = await imports.findOne({ barcode: IMPORTED });
    expect(stored).toMatchObject({ status: 'pending', productId: null, mappedAt: null });
    expect(stored.payload).toEqual(petFood(IMPORTED));
  });

  it('makes the proposal again from the stored response, without calling the API', async () => {
    const calls = fetch.mock.calls.length;
    const response = await admin.get(`/api/admin/imports/${imported.id}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual(imported);
    expect(fetch.mock.calls.length).toBe(calls);
  });

  it('creates the completed product as an unverified draft, then links the import (RG-19)', async () => {
    const { brandId, ...proposal } = imported.proposal;
    const response = await admin
      .post('/api/admin/products')
      .set(ORIGIN)
      .send({
        ...proposal,
        importId: imported.id,
        productLineId: line.id,
        name: `${prefix} Mini Senior`,
        verificationStatus: 'verified',
        packagings: [{ netWeightG: 3000, ean: IMPORTED }],
        sources: [],
      });
    const product = response.body.data;

    expect(brandId).toBe(brand.id);
    expect(response.status).toBe(201);
    expect(product).toMatchObject({ status: 'draft', verificationStatus: 'unverified' });
    expect(product.sources).toEqual([
      expect.objectContaining({
        sourceType: 'open_pet_food_facts',
        url: `https://world.openpetfoodfacts.org/product/${IMPORTED}`,
        externalId: IMPORTED,
      }),
    ]);
    expect(await imports.findOne({ barcode: IMPORTED })).toMatchObject({
      status: 'mapped',
      productId: product.id,
      mappedAt: expect.any(Date),
    });

    const again = await admin
      .post('/api/admin/products')
      .set(ORIGIN)
      .send({ ...proposal, importId: imported.id, productLineId: line.id, name: `${prefix} Copie`, packagings: [] });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('IMPORT_NOT_PENDING');
  });

  it('refuses a barcode already used, in any writing, without calling Open Pet Food Facts', async () => {
    const product = await Product.findOne({ where: { productLineId: line.id } });
    await Packaging.create({ productId: product.id, netWeightG: 12000, ean: UPC });
    const calls = fetch.mock.calls.length;

    for (const barcode of [IMPORTED, `0${UPC}`]) {
      const response = await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode });
      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({
        code: 'BARCODE_ALREADY_USED',
        detail: `This barcode is already used by the product "${prefix} Mini Senior".`,
      });
    }
    expect(fetch.mock.calls.length).toBe(calls);
  });

  it('answers an explicit error and stores nothing for an unknown barcode or another type of product', async () => {
    const unknown = await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode: UNKNOWN });
    expect(unknown.status).toBe(404);
    expect(unknown.body.code).toBe('UNKNOWN_BARCODE');

    const otherType = await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode: OTHER_TYPE });
    expect(otherType.status).toBe(422);
    expect(otherType.body.code).toBe('NOT_PET_FOOD');

    expect(await imports.countDocuments({ barcode: { $in: [UNKNOWN, OTHER_TYPE] } })).toBe(0);
  });

  it('checks the barcode before any call', async () => {
    const calls = fetch.mock.calls.length;
    const response = await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode: '3182550846128' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'barcode', message: 'Must be a valid barcode (8, 12, 13 or 14 digits).' },
    ]);
    expect(fetch.mock.calls.length).toBe(calls);
  });

  it('discards a pending import, once', async () => {
    const { id } = (await admin.post('/api/admin/imports').set(ORIGIN).send({ barcode: DISCARDED })).body.data;

    const response = await admin.patch(`/api/admin/imports/${id}`).set(ORIGIN).send({ status: 'rejected' });
    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({ id, status: 'rejected', productId: null });

    const again = await admin.patch(`/api/admin/imports/${id}`).set(ORIGIN).send({ status: 'rejected' });
    expect(again.status).toBe(409);

    const other = await admin.patch(`/api/admin/imports/${id}`).set(ORIGIN).send({ status: 'mapped' });
    expect(other.status).toBe(400);
    expect(again.body.code).toBe('IMPORT_NOT_PENDING');
  });

  it('answers 404 for an unknown import and 400 for a malformed id', async () => {
    expect((await admin.get('/api/admin/imports/000000000000000000000000')).status).toBe(404);
    expect((await admin.get('/api/admin/imports/not-an-id')).status).toBe(400);
  });
});
