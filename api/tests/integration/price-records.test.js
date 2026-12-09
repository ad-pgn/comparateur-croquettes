import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { todayInFrance } from '../../src/calculators/prices.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { ReferenceRepository } from '../../src/repositories/ReferenceRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { PriceRecordService } from '../../src/services/PriceRecordService.js';
import { ReferenceService } from '../../src/services/ReferenceService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Packaging, PriceRecord, Seller } = models;
const suffix = Date.now();
const adminEmail = `admin-price-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `Zz Prix ${suffix}`;

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  referenceService: new ReferenceService({ referenceRepository: new ReferenceRepository({ models }) }),
  priceRecordService: new PriceRecordService({ priceRecordRepository: new PriceRecordRepository({ models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

/** Date `days` days before today in France, as `YYYY-MM-DD`. */
function daysAgo(days) {
  const today = Date.parse(`${todayInFrance()}T00:00:00Z`);
  return new Date(today - days * 86_400_000).toISOString().slice(0, 10);
}

let admin;
let line;
let seller;
let otherSeller;

/** A product with one package size of `netWeightG` grams. */
async function productWithPackaging(name, status = 'draft', netWeightG = 12000) {
  const product = await Product.create({
    name: `${prefix} ${name}`,
    slug: `zz-prix-${suffix}-${name.toLowerCase()}`,
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    status,
  });
  const packaging = await Packaging.create({ productId: product.id, netWeightG });
  return { product, packaging };
}

/** Records a price through the API. */
function record(packaging, values = {}) {
  return admin
    .post('/api/admin/price-records')
    .set(ORIGIN)
    .send({
      packagingId: packaging.id,
      sellerId: seller.id,
      price: 59.9,
      priceType: 'retailer',
      recordedOn: daysAgo(1),
      url: 'https://www.exemple.fr/produit',
      ...values,
    });
}

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
  const brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-prix-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  seller = await Seller.create({ name: `${prefix} Enseigne` });
  otherSeller = await Seller.create({ name: `${prefix} Autre enseigne` });
});

afterAll(async () => {
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { name: `${prefix} Marque` } });
  await Seller.destroy({ where: { name: { [Op.startsWith]: prefix } } });
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

describe('Price records with the MySQL database (US-19)', () => {
  it('records a price and calculates its price per kg (RG-05)', async () => {
    const { product, packaging } = await productWithPackaging('Adulte');

    const response = await record(packaging);

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      price: 59.9,
      pricePerKg: 4.99,
      priceType: 'retailer',
      isLatest: true,
      isOutdated: false,
      seller: { id: seller.id },
      packaging: { id: packaging.id, netWeightG: 12000 },
      product: { id: product.id, status: 'draft' },
    });
  });

  it('refuses an unknown package size or seller', async () => {
    const response = await record({ id: 999999 }, { sellerId: 999999 });

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error) => error.field)).toEqual(['packagingId', 'sellerId']);
  });

  it('keeps the previous records: the history of a product shows them, only the newest being the latest', async () => {
    const { product, packaging } = await productWithPackaging('Historique');
    await record(packaging, { price: 55.5, recordedOn: daysAgo(30) });
    await record(packaging, { price: 57.9, recordedOn: daysAgo(2) });

    const response = await admin.get(`/api/admin/price-records?product=${product.id}`);

    expect(response.body.data.map((item) => [item.price, item.isLatest])).toEqual([
      [57.9, true],
      [55.5, false],
    ]);
  });

  it('lists the records to update: latest records older than 90 days, archived products excepted (RG-06)', async () => {
    const outdated = await productWithPackaging('Ancien');
    await record(outdated.packaging, { recordedOn: daysAgo(120) });
    // Updated since: the old record is not to update any more.
    const updated = await productWithPackaging('Actualise');
    await record(updated.packaging, { recordedOn: daysAgo(150) });
    await record(updated.packaging, { recordedOn: daysAgo(3) });
    // Old record at another seller of the same package size: to update too.
    await record(updated.packaging, { sellerId: otherSeller.id, recordedOn: daysAgo(91) });
    const archived = await productWithPackaging('Archive', 'archived');
    await record(archived.packaging, { recordedOn: daysAgo(200) });

    const response = await admin.get('/api/admin/price-records?outdated=true&pageSize=50');
    const ours = response.body.data.filter((item) => item.product.name.startsWith(prefix));

    expect(ours.map((item) => [item.product.name, item.seller.name])).toEqual([
      [`${prefix} Actualise`, `${prefix} Autre enseigne`],
      [`${prefix} Ancien`, `${prefix} Enseigne`],
    ]);
    expect(ours.every((item) => item.isOutdated)).toBe(true);
  });

  it('refuses to delete the last price record of a published product, and deletes the others', async () => {
    const { packaging } = await productWithPackaging('Publie', 'published');
    const first = (await record(packaging, { recordedOn: daysAgo(10) })).body.data;
    const second = (await record(packaging, { recordedOn: daysAgo(5) })).body.data;

    const allowed = await admin.delete(`/api/admin/price-records/${first.id}`).set(ORIGIN);
    const refused = await admin.delete(`/api/admin/price-records/${second.id}`).set(ORIGIN);

    expect(allowed.status).toBe(204);
    expect(refused.status).toBe(422);
    expect(refused.body.code).toBe('PUBLICATION_REQUIREMENTS_NOT_MET');
    expect(await PriceRecord.findByPk(second.id)).not.toBeNull();
    expect((await admin.delete('/api/admin/price-records/999999').set(ORIGIN)).status).toBe(404);
  });

  it('manages the sellers, with their number of price records, and refuses to delete one in use', async () => {
    const list = await admin.get(`/api/admin/sellers?q=${encodeURIComponent(`${prefix} Enseigne`)}`);
    const duplicate = await admin
      .post('/api/admin/sellers')
      .set(ORIGIN)
      .send({ name: `${prefix} ENSEIGNE` });
    const deletion = await admin.delete(`/api/admin/sellers/${seller.id}`).set(ORIGIN);

    expect(list.body.data[0]).toMatchObject({ id: seller.id, websiteUrl: null });
    expect(list.body.data[0].priceRecordCount).toBeGreaterThan(0);
    expect(duplicate.status).toBe(409);
    expect(deletion.status).toBe(409);
    expect(deletion.body.detail).toMatch(/^This item is used by \d+ price records and cannot be deleted\.$/);
  });
});
