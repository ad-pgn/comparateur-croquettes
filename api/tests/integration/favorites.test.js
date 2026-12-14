import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { FavoriteRepository } from '../../src/repositories/FavoriteRepository.js';
import { PriceRecordRepository } from '../../src/repositories/PriceRecordRepository.js';
import { PublicProductRepository } from '../../src/repositories/PublicProductRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { FavoriteService } from '../../src/services/FavoriteService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { PublicProductService } from '../../src/services/PublicProductService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Favorite, UserAccount } = models;
const suffix = Date.now();
const memberEmail = `favoris-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  favoriteService: new FavoriteService({
    favoriteRepository: new FavoriteRepository({ models }),
    publicProductService: new PublicProductService({
      publicProductRepository: new PublicProductRepository({ models }),
      priceRecordRepository: new PriceRecordRepository({ models }),
    }),
  }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let line;
let published;
let other;
let draft;
let member;

beforeAll(async () => {
  const brand = await Brand.create({ name: `Zz Favoris ${suffix}`, slug: `zz-favoris-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  const base = { productLineId: line.id, speciesId: 1, foodTypeId: 1, verificationStatus: 'verified' };
  const create = (name, status) => Product.create({ ...base, name, slug: `zz-favoris-${suffix}-${name}`, status });
  [published, other, draft] = await Promise.all([
    create('adulte', 'published'),
    create('senior', 'published'),
    create('brouillon', 'draft'),
  ]);
  await authService.register({ email: memberEmail, password: PASSWORD, privacyAccepted: true });
  member = request.agent(app);
  const login = await member
    .post('/api/auth/login')
    .set('Origin', config.appOrigin)
    .send({ email: memberEmail, password: PASSWORD });
  expect(login.status).toBe(200);
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email: memberEmail } });
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { slug: `zz-favoris-${suffix}` } });
  await databases.close();
});

const put = (id) => member.put(`/api/me/favorites/${id}`).set('Origin', config.appOrigin);

describe('Favourites with the MySQL database (US-11, RG-16)', () => {
  it('stores a product once only, even when added twice at the same time', async () => {
    const responses = await Promise.all([put(published.id), put(published.id)]);

    expect(responses.map((response) => response.status)).toEqual([204, 204]);
    expect(await Favorite.count({ where: { productId: published.id } })).toBe(1);
    expect((await put(draft.id)).status).toBe(404);
  });

  it('lists the favourites, and keeps a product archived since then as withdrawn (RG-11)', async () => {
    await put(other.id);
    await other.update({ status: 'archived' });

    const { data } = (await member.get('/api/me/favorites')).body;

    expect(data.map((item) => [item.name, item.withdrawn])).toEqual([
      ['senior', true],
      ['adulte', false],
    ]);
    expect(data[1]).toMatchObject({ brand: { name: `Zz Favoris ${suffix}` }, productLine: { name: 'Essentielle' } });
  });

  it('removes a favourite', async () => {
    const response = await member.delete(`/api/me/favorites/${published.id}`).set('Origin', config.appOrigin);

    expect(response.status).toBe(204);
    expect(await Favorite.count({ where: { productId: published.id } })).toBe(0);
  });
});
