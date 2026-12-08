import { Op } from 'sequelize';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { BrandRepository } from '../../src/repositories/BrandRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { BrandService } from '../../src/services/BrandService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product } = models;
const suffix = Date.now();
const adminEmail = `admin-brand-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `Zz Marque ${suffix}`;

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  brandService: new BrandService({ brandRepository: new BrandRepository({ models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let admin;

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
});

afterAll(async () => {
  const ids = (await Brand.findAll({ where: { name: { [Op.startsWith]: prefix } } })).map((brand) => brand.id);
  const lines = await ProductLine.findAll({ where: { brandId: ids } });
  await Product.destroy({ where: { productLineId: lines.map((line) => line.id) } });
  await ProductLine.destroy({ where: { brandId: ids } });
  await Brand.destroy({ where: { id: ids } });
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

/** Creates a brand through the API and returns it. */
async function createBrand(name, websiteUrl) {
  const response = await admin.post('/api/admin/brands').set(ORIGIN).send({ name, websiteUrl });
  expect(response.status).toBe(201);
  return response.body.data;
}

describe('Brands and product lines with the MySQL database (US-16)', () => {
  it('creates a brand with its slug and counts, and refuses the same name whatever the case and accents', async () => {
    const brand = await createBrand(`${prefix} Santé`, 'https://www.exemple.fr');
    const duplicate = await admin
      .post('/api/admin/brands')
      .set(ORIGIN)
      .send({ name: `${prefix} SANTE` });

    expect(brand).toMatchObject({
      name: `${prefix} Santé`,
      slug: `zz-marque-${suffix}-sante`,
      websiteUrl: 'https://www.exemple.fr',
      productLineCount: 0,
      productCount: 0,
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.errors).toEqual([{ field: 'name', message: 'Already used.' }]);
  });

  it('keeps product line names unique within their brand only', async () => {
    const first = await createBrand(`${prefix} A`);
    const second = await createBrand(`${prefix} B`);

    const lineA = await admin.post('/api/admin/product-lines').set(ORIGIN).send({ name: 'Adulte', brandId: first.id });
    const sameBrand = await admin
      .post('/api/admin/product-lines')
      .set(ORIGIN)
      .send({ name: 'ADULTE', brandId: first.id });
    const otherBrand = await admin
      .post('/api/admin/product-lines')
      .set(ORIGIN)
      .send({ name: 'Adulte', brandId: second.id });
    const list = await admin.get(`/api/admin/product-lines?brand=${first.id}`);

    expect(lineA.status).toBe(201);
    expect(lineA.body.data).toMatchObject({ name: 'Adulte', slug: 'adulte', brandId: first.id, productCount: 0 });
    expect(sameBrand.status).toBe(409);
    expect(otherBrand.status).toBe(201);
    expect(list.body.data.map((line) => line.name)).toEqual(['Adulte']);
    expect((await admin.get(`/api/admin/brands/${first.id}`)).body.data.productLineCount).toBe(1);
  });

  it('refuses to delete a brand or a line used by a product, with the number of products', async () => {
    const brand = await createBrand(`${prefix} Utilisée`);
    const line = await ProductLine.create({ name: 'Senior', slug: 'senior', brandId: brand.id });
    await Product.create({
      name: `${prefix} produit`,
      slug: `zz-produit-${suffix}`,
      productLineId: line.id,
      speciesId: 1,
      foodTypeId: 1,
    });

    const brandDeletion = await admin.delete(`/api/admin/brands/${brand.id}`).set(ORIGIN);
    const lineDeletion = await admin.delete(`/api/admin/product-lines/${line.id}`).set(ORIGIN);

    expect(brandDeletion.status).toBe(409);
    expect(brandDeletion.body.detail).toBe('This brand is used by 1 product and cannot be deleted.');
    expect(lineDeletion.body.detail).toBe('This product line is used by 1 product and cannot be deleted.');
    expect(await Brand.findByPk(brand.id)).not.toBeNull();
  });

  it('deletes a brand without products together with its lines, in one transaction', async () => {
    const brand = await createBrand(`${prefix} Vide`);
    await ProductLine.bulkCreate([
      { name: 'Chiot', slug: 'chiot', brandId: brand.id },
      { name: 'Light', slug: 'light', brandId: brand.id },
    ]);

    const response = await admin.delete(`/api/admin/brands/${brand.id}`).set(ORIGIN);

    expect(response.status).toBe(204);
    expect(await ProductLine.count({ where: { brandId: brand.id } })).toBe(0);
    expect(await Brand.findByPk(brand.id)).toBeNull();
  });

  it('cancels the whole deletion when the foreign key refuses one line', async () => {
    const brand = await Brand.findOne({ where: { name: `${prefix} Utilisée` } });

    await expect(new BrandRepository({ models }).deleteBrand(brand.id)).rejects.toMatchObject({
      code: 'REFERENCE_IN_USE',
    });
    // The empty lines were not deleted either: the transaction was rolled back.
    expect(await ProductLine.count({ where: { brandId: brand.id } })).toBe(1);
  });

  it('follows the name with the slug when a brand is renamed', async () => {
    const brand = await createBrand(`${prefix} Ancien nom`);

    const response = await admin
      .patch(`/api/admin/brands/${brand.id}`)
      .set(ORIGIN)
      .send({ name: `${prefix} Nouveau nom` });

    expect(response.body.data.slug).toBe(`zz-marque-${suffix}-nouveau-nom`);
  });

  it('refuses a product line for an unknown brand', async () => {
    const response = await admin.post('/api/admin/product-lines').set(ORIGIN).send({ name: 'Adulte', brandId: 999999 });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'brandId', message: 'Unknown brand.' }]);
  });
});
