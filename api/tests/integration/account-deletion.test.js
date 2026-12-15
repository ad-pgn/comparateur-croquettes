import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, UserAccount, Favorite, Comparison, ComparisonProduct, SavedSearch, Session } =
  models;
const suffix = Date.now();
const email = `suppression-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let line;
let user;

beforeAll(async () => {
  const brand = await Brand.create({ name: `Zz Suppression ${suffix}`, slug: `zz-suppression-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  const base = {
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    verificationStatus: 'verified',
    status: 'published',
  };
  const [adult, senior] = await Promise.all(
    ['adulte', 'senior'].map((name) => Product.create({ ...base, name, slug: `zz-suppression-${suffix}-${name}` })),
  );
  user = await authService.register({ email, password: PASSWORD, privacyAccepted: true });
  await Favorite.create({ userAccountId: user.id, productId: adult.id });
  const comparison = await Comparison.create({ name: 'Pour Filou', userAccountId: user.id });
  await ComparisonProduct.bulkCreate([
    { comparisonId: comparison.id, productId: adult.id, displayOrder: 1 },
    { comparisonId: comparison.id, productId: senior.id, displayOrder: 2 },
  ]);
  await SavedSearch.create({ name: 'Adulte', criteria: { q: 'adulte' }, userAccountId: user.id });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email } });
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { slug: `zz-suppression-${suffix}` } });
  await databases.close();
});

async function loggedIn() {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

describe('Deletion of an account with the MySQL database (US-14, RG-17)', () => {
  it('deletes the account with its favourites, comparisons, searches and sessions; the products stay', async () => {
    const member = await loggedIn();
    await loggedIn();
    const [comparison] = await Comparison.findAll({ where: { userAccountId: user.id } });
    expect(await Session.count({ where: { userAccountId: user.id } })).toBe(2);

    const response = await member.delete('/api/me').set('Origin', config.appOrigin).send({ currentPassword: PASSWORD });

    expect(response.status).toBe(204);
    expect(await UserAccount.count({ where: { id: user.id } })).toBe(0);
    expect(await Favorite.count({ where: { userAccountId: user.id } })).toBe(0);
    expect(await Comparison.count({ where: { userAccountId: user.id } })).toBe(0);
    expect(await ComparisonProduct.count({ where: { comparisonId: comparison.id } })).toBe(0);
    expect(await SavedSearch.count({ where: { userAccountId: user.id } })).toBe(0);
    expect(await Session.count({ where: { userAccountId: user.id } })).toBe(0);
    expect(await Product.count({ where: { productLineId: line.id } })).toBe(2);
    expect((await member.get('/api/auth/me')).status).toBe(401);
  });
});
