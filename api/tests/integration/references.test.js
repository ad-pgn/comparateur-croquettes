import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { ReferenceRepository } from '../../src/repositories/ReferenceRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { ReferenceService } from '../../src/services/ReferenceService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Ingredient, Constituent, LifeStage, Brand, ProductLine, Product, ProductIngredient } = models;
const suffix = Date.now();
const adminEmail = `admin-ref-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `zz-ref-${suffix}`;

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  referenceService: new ReferenceService({ referenceRepository: new ReferenceRepository({ models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let admin;
let brand;

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
  brand = await Brand.create({ name: prefix, slug: prefix });
});

afterAll(async () => {
  // The product first: its links to the ingredients are deleted with it (CASCADE).
  const lines = await ProductLine.findAll({ where: { brandId: brand.id } });
  await Product.destroy({ where: { productLineId: lines.map((line) => line.id) } });
  await ProductLine.destroy({ where: { brandId: brand.id } });
  await brand.destroy();
  await Ingredient.destroy({ where: { name: [`${prefix} Poulet`, `${prefix} Riz 50%`, `${prefix} Maïs`] } });
  await LifeStage.destroy({ where: { name: `${prefix} Junior` } });
  await Constituent.destroy({ where: { code: `zz_${suffix}` } });
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

describe('Reference lists with the MySQL database (US-18)', () => {
  it('refuses a name that differs only by case or accents (accent-insensitive collation)', async () => {
    const created = await admin
      .post('/api/admin/ingredients')
      .set(ORIGIN)
      .send({ name: `${prefix} Maïs` });
    const duplicate = await admin
      .post('/api/admin/ingredients')
      .set(ORIGIN)
      .send({ name: `${prefix} MAIS` });

    expect(created.status).toBe(201);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.errors).toEqual([{ field: 'name', message: 'Already used.' }]);
  });

  it('names the right field when a constituent repeats a code or a name', async () => {
    const values = { code: `zz_${suffix}`, name: `${prefix} Taurine`, unit: 'mg/kg', displayOrder: 99 };
    const created = await admin.post('/api/admin/constituents').set(ORIGIN).send(values);
    const sameCode = await admin
      .post('/api/admin/constituents')
      .set(ORIGIN)
      .send({ ...values, name: `${prefix} Autre` });
    const sameName = await admin
      .post('/api/admin/constituents')
      .set(ORIGIN)
      .send({ ...values, code: `zz_other_${suffix}` });

    expect(created.body.data).toMatchObject({ isMandatory: false, displayOrder: 99, productCount: 0 });
    expect(sameCode.body.errors).toEqual([{ field: 'code', message: 'Already used.' }]);
    expect(sameName.body.errors).toEqual([{ field: 'name', message: 'Already used.' }]);
  });

  it('counts the products using an item, and refuses to delete it', async () => {
    const ingredient = await Ingredient.create({ name: `${prefix} Poulet` });
    const line = await ProductLine.create({ name: prefix, slug: prefix, brandId: brand.id });
    const product = await Product.create({
      name: prefix,
      slug: prefix,
      productLineId: line.id,
      speciesId: 1,
      foodTypeId: 1,
    });
    await ProductIngredient.create({ productId: product.id, ingredientId: ingredient.id, labelOrder: 1 });

    const list = await admin.get(`/api/admin/ingredients?q=${encodeURIComponent(`${prefix} Poulet`)}`);
    const deletion = await admin.delete(`/api/admin/ingredients/${ingredient.id}`).set(ORIGIN);

    expect(list.body.data).toEqual([{ id: ingredient.id, name: `${prefix} Poulet`, productCount: 1 }]);
    expect(deletion.status).toBe(409);
    expect(deletion.body.detail).toBe('This item is used by 1 product and cannot be deleted.');
    expect(await Ingredient.findByPk(ingredient.id)).not.toBeNull();
  });

  it('lets the foreign key refuse the deletion even without the check of the service', async () => {
    const ingredient = await Ingredient.findOne({ where: { name: `${prefix} Poulet` } });

    await expect(new ReferenceRepository({ models }).delete('ingredients', ingredient.id)).rejects.toMatchObject({
      code: 'REFERENCE_IN_USE',
    });
  });

  it('searches the % character literally', async () => {
    await Ingredient.create({ name: `${prefix} Riz 50%` });

    const percent = await admin.get(`/api/admin/ingredients?q=${encodeURIComponent(`${prefix} Riz 50%`)}`);
    const wildcard = await admin.get(`/api/admin/ingredients?q=${encodeURIComponent(`${prefix}%`)}`);

    expect(percent.body.data.map((item) => item.name)).toEqual([`${prefix} Riz 50%`]);
    expect(wildcard.body.meta.totalItems).toBe(0);
  });

  it('creates a life stage for dogs, then deletes it', async () => {
    const created = await admin
      .post('/api/admin/life-stages')
      .set(ORIGIN)
      .send({ name: `${prefix} Junior` });
    const stored = await LifeStage.findByPk(created.body.data.id, { include: 'species' });
    const deletion = await admin.delete(`/api/admin/life-stages/${created.body.data.id}`).set(ORIGIN);

    expect(stored.species.name).toBe('Chien');
    expect(deletion.status).toBe(204);
    expect(await LifeStage.findByPk(created.body.data.id)).toBeNull();
  });

  it('keeps the life stages in their natural order by default', async () => {
    const response = await admin.get('/api/admin/life-stages');

    expect(response.body.data.slice(0, 3).map((item) => item.name)).toEqual(['Chiot', 'Adulte', 'Senior']);
  });

  it('refuses to delete a protected constituent', async () => {
    const protein = await Constituent.findOne({ where: { code: 'protein' } });

    const response = await admin.delete(`/api/admin/constituents/${protein.id}`).set(ORIGIN);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('REFERENCE_PROTECTED');
  });
});
