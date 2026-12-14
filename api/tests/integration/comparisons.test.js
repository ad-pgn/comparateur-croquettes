import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { ComparisonRepository } from '../../src/repositories/ComparisonRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { ComparisonService } from '../../src/services/ComparisonService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models, sequelize } = databases;
const { Brand, ProductLine, Product, Comparison, ComparisonProduct, UserAccount } = models;
const suffix = Date.now();
const memberEmail = `comparaisons-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  comparisonService: new ComparisonService({ comparisonRepository: new ComparisonRepository({ sequelize, models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let line;
let products;
let member;

beforeAll(async () => {
  const brand = await Brand.create({ name: `Zz Comparaisons ${suffix}`, slug: `zz-comparaisons-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  const base = { productLineId: line.id, speciesId: 1, foodTypeId: 1, verificationStatus: 'verified' };
  products = await Promise.all(
    ['adulte', 'senior', 'brouillon'].map((name, index) =>
      Product.create({
        ...base,
        name,
        slug: `zz-comparaisons-${suffix}-${name}`,
        status: index < 2 ? 'published' : 'draft',
      }),
    ),
  );
  await authService.register({ email: memberEmail, password: PASSWORD, privacyAccepted: true });
  member = request.agent(app);
  await member.post('/api/auth/login').set('Origin', config.appOrigin).send({ email: memberEmail, password: PASSWORD });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email: memberEmail } });
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { slug: `zz-comparaisons-${suffix}` } });
  await databases.close();
});

describe('Saving a comparison with the MySQL database (US-12)', () => {
  it('stores the comparison of the member with its products, in their order', async () => {
    const [adult, senior] = products;

    const response = await member
      .post('/api/me/comparisons')
      .set('Origin', config.appOrigin)
      .send({ name: 'Pour Filou', productIds: [senior.id, adult.id] });

    expect(response.status).toBe(201);
    const saved = await Comparison.findByPk(response.body.data.id);
    const user = await UserAccount.findOne({ where: { email: memberEmail } });
    expect(saved).toMatchObject({ name: 'Pour Filou', userAccountId: user.id });
    const items = await ComparisonProduct.findAll({
      where: { comparisonId: saved.id },
      order: [['displayOrder', 'ASC']],
    });
    expect(items.map((item) => [item.productId, item.displayOrder])).toEqual([
      [senior.id, 1],
      [adult.id, 2],
    ]);
  });

  it('saves nothing when a product is not published', async () => {
    const before = await Comparison.count();

    const response = await member
      .post('/api/me/comparisons')
      .set('Origin', config.appOrigin)
      .send({ name: 'Avec un brouillon', productIds: [products[0].id, products[2].id] });

    expect(response.status).toBe(400);
    expect(await Comparison.count()).toBe(before);
  });
});

describe('Managing saved comparisons with the MySQL database (US-13, RG-11)', () => {
  it('lists the products of each comparison in their order, an archived product flagged as withdrawn', async () => {
    const [adult, senior] = products;
    await member
      .post('/api/me/comparisons')
      .set('Origin', config.appOrigin)
      .send({ name: 'Avant archivage', productIds: [adult.id, senior.id] });
    await senior.update({ status: 'archived' });

    const { data } = (await member.get('/api/me/comparisons')).body;

    expect(data[0].name).toBe('Avant archivage');
    expect(data[0].products.map((product) => [product.name, product.withdrawn])).toEqual([
      ['adulte', false],
      ['senior', true],
    ]);
    expect(data[0].products[0].brand.name).toBe(`Zz Comparaisons ${suffix}`);
    await senior.update({ status: 'published' });
  });

  it('deletes a comparison with its products', async () => {
    const { data } = (await member.get('/api/me/comparisons')).body;
    const { id } = data[0];

    const response = await member.delete(`/api/me/comparisons/${id}`).set('Origin', config.appOrigin);

    expect(response.status).toBe(204);
    expect(await Comparison.count({ where: { id } })).toBe(0);
    expect(await ComparisonProduct.count({ where: { comparisonId: id } })).toBe(0);
  });
});
