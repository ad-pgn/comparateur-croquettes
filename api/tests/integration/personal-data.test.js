import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { ComparisonRepository } from '../../src/repositories/ComparisonRepository.js';
import { FavoriteRepository } from '../../src/repositories/FavoriteRepository.js';
import { PersonalDataRepository } from '../../src/repositories/PersonalDataRepository.js';
import { SavedSearchRepository } from '../../src/repositories/SavedSearchRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { PersonalDataService } from '../../src/services/PersonalDataService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models, sequelize } = databases;
const { Brand, ProductLine, Product, Ingredient, LifeStage, UserAccount, Favorite, Comparison, ComparisonProduct } =
  models;
const { SavedSearch } = models;
const suffix = Date.now();
const email = `export-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  personalDataService: new PersonalDataService({
    personalDataRepository: new PersonalDataRepository({ models }),
    favoriteRepository: new FavoriteRepository({ models }),
    comparisonRepository: new ComparisonRepository({ sequelize, models }),
    savedSearchRepository: new SavedSearchRepository({ sequelize, models }),
    appOrigin: config.appOrigin,
  }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let brand;
let line;
let ingredient;
let member;

beforeAll(async () => {
  brand = await Brand.create({ name: `Zz Export ${suffix}`, slug: `zz-export-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  const base = { productLineId: line.id, speciesId: 1, foodTypeId: 1, verificationStatus: 'verified' };
  const [adult, senior] = await Promise.all(
    [
      ['adulte', 'published'],
      ['senior', 'archived'],
    ].map(([name, status]) => Product.create({ ...base, name, status, slug: `zz-export-${suffix}-${name}` })),
  );
  ingredient = await Ingredient.create({ name: `Poulet ${suffix}` });
  const adultStage = await LifeStage.findOne({ where: { name: 'Adulte' } });
  const user = await authService.register({ email, password: PASSWORD, privacyAccepted: true });
  await Favorite.create({ userAccountId: user.id, productId: adult.id });
  const comparison = await Comparison.create({ name: 'Pour Filou', userAccountId: user.id });
  await ComparisonProduct.bulkCreate([
    { comparisonId: comparison.id, productId: adult.id, displayOrder: 1 },
    { comparisonId: comparison.id, productId: senior.id, displayOrder: 2 },
  ]);
  await SavedSearch.create({
    name: 'Sans poulet',
    criteria: {
      lifeStage: String(adultStage.id),
      brand: `${brand.id},999999`,
      excludeIngredients: String(ingredient.id),
      range: ['protein::30'],
      sort: '-pricePerKg',
    },
    userAccountId: user.id,
  });
  member = request.agent(app);
  await member.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email } });
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await brand.destroy();
  await ingredient.destroy();
  await databases.close();
});

describe('Export of the personal data with the MySQL database (US-C5)', () => {
  it('reads the account, favourites, comparisons and searches, with the names of the filters', async () => {
    const response = await member.get('/api/me/export');

    expect(response.status).toBe(200);
    const { account, favorites, comparisons, savedSearches } = response.body;
    const stored = await UserAccount.findOne({ where: { email } });
    expect(account).toEqual({
      email,
      role: 'member',
      createdAt: stored.createdAt.toISOString(),
      privacyAcceptedAt: stored.privacyAcceptedAt.toISOString(),
      lastLoginAt: stored.lastLoginAt.toISOString(),
    });
    expect(favorites.map(({ product, brand: brandName, withdrawn }) => [product, brandName, withdrawn])).toEqual([
      ['adulte', `Zz Export ${suffix}`, false],
    ]);
    expect(favorites[0].url).toBe(`${config.appOrigin}/croquettes/zz-export-${suffix}-adulte`);
    expect(comparisons[0].products.map(({ product, url, withdrawn }) => [product, url === null, withdrawn])).toEqual([
      ['adulte', false, false],
      ['senior', true, true],
    ]);
    // The brand 999999 does not exist: left out, without error.
    expect(savedSearches).toEqual([
      {
        name: 'Sans poulet',
        savedAt: expect.any(String),
        criteria: {
          brands: [`Zz Export ${suffix}`],
          lifeStages: ['Adulte'],
          excludedIngredients: [`Poulet ${suffix}`],
          ranges: [{ constituent: 'Protéines brutes', min: null, max: 30, unit: '%' }],
          sort: '-pricePerKg',
        },
      },
    ]);
    // The password hash stays in the database.
    expect(response.text).not.toContain('$argon2');
  });
});
