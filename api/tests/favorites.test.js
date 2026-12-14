import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { FavoriteService } from '../src/services/FavoriteService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';

/** Products of the catalogue: 12 and 15 published, 20 archived, 30 a draft. */
const PRODUCTS = {
  12: { id: 12, slug: 'marque-a-mini', name: 'Mini Adult', status: 'published' },
  15: { id: 15, slug: 'marque-a-maxi', name: 'Maxi Adult', status: 'published' },
  20: { id: 20, slug: 'marque-a-senior', name: 'Senior', status: 'archived' },
  30: { id: 30, slug: 'marque-a-brouillon', name: 'Brouillon', status: 'draft' },
};
const line = { name: 'Essentielle', slug: 'essentielle', brand: { name: 'Marque A', slug: 'marque-a' } };

/** Favourites kept in memory, like the table: one row per member and product (RG-16). */
class FakeFavoriteRepository {
  rows = [];

  async listOf(userAccountId) {
    return this.rows
      .filter((row) => row.userAccountId === userAccountId)
      .toReversed()
      .map((row) => ({ ...row, product: { ...PRODUCTS[row.productId], productLine: line } }));
  }

  async isPublished(productId) {
    return PRODUCTS[productId]?.status === 'published';
  }

  async add(userAccountId, productId) {
    if (!this.rows.some((row) => row.userAccountId === userAccountId && row.productId === productId)) {
      this.rows.push({ userAccountId, productId, addedAt: new Date(`2026-12-1${this.rows.length}T10:00:00Z`) });
    }
  }

  async remove(userAccountId, productId) {
    this.rows = this.rows.filter((row) => !(row.userAccountId === userAccountId && row.productId === productId));
  }
}

let app;
let favoriteRepository;
let publicProductService;

beforeEach(async () => {
  const authService = new AuthService({
    userRepository: new FakeUserRepository(),
    passwordService: new PasswordService(),
  });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: 'autre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  favoriteRepository = new FakeFavoriteRepository();
  publicProductService = {
    cards: vi.fn(async (ids) =>
      ids.map((id) => ({ ...PRODUCTS[id], brand: line.brand, productLine: line, bestPrice: { pricePerKg: 4.6 } })),
    ),
  };
  const favoriteService = new FavoriteService({ favoriteRepository, publicProductService });
  app = createApp({ config, authService, favoriteService, logger: { error: vi.fn() } });
});

/** Agent logged in with the given account, as from the web application. */
async function loggedIn(email) {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .set('Origin', config.appOrigin)
    .send({ email, password: PASSWORD });
  expect(response.status).toBe(200);
  return agent;
}

const put = (agent, id) => agent.put(`/api/me/favorites/${id}`).set('Origin', config.appOrigin);
const remove = (agent, id) => agent.delete(`/api/me/favorites/${id}`).set('Origin', config.appOrigin);

describe('Favourites of a member (US-11, RG-16)', () => {
  it('refuses a visitor with 401 and an administrator with 403', async () => {
    expect((await request(app).get('/api/me/favorites')).status).toBe(401);
    expect((await put(request(app), 12)).status).toBe(401);

    const admin = await loggedIn('admin@exemple.fr');
    expect((await admin.get('/api/me/favorites')).status).toBe(403);
  });

  it('adds a product once only, even when added twice, and removes it', async () => {
    const member = await loggedIn('membre@exemple.fr');

    expect((await put(member, 12)).status).toBe(204);
    expect((await put(member, 12)).status).toBe(204);
    expect((await put(member, 15)).status).toBe(204);
    const list = await member.get('/api/me/favorites');

    expect(list.status).toBe(200);
    // The most recently added first.
    expect(list.body.data.map((item) => [item.id, item.withdrawn])).toEqual([
      [15, false],
      [12, false],
    ]);
    expect(list.body.data[0]).toMatchObject({ name: 'Maxi Adult', bestPrice: { pricePerKg: 4.6 } });

    expect((await remove(member, 12)).status).toBe(204);
    // Removing a product that is not there is not an error.
    expect((await remove(member, 12)).status).toBe(204);
    expect((await member.get('/api/me/favorites')).body.data.map((item) => item.id)).toEqual([15]);
  });

  it('refuses a product that is not published, and an id that is not one', async () => {
    const member = await loggedIn('membre@exemple.fr');

    for (const id of [30, 20, 999]) {
      const response = await put(member, id);
      expect(response.status).toBe(404);
    }
    const invalid = await put(member, 'abc');
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors[0].field).toBe('productId');
  });

  it('keeps a product archived since it was added, as withdrawn, without price (RG-11)', async () => {
    const member = await loggedIn('membre@exemple.fr');
    await put(member, 12);
    // Archived after it was added.
    favoriteRepository.rows.push({
      userAccountId: favoriteRepository.rows[0].userAccountId,
      productId: 20,
      addedAt: new Date(),
    });

    const { data } = (await member.get('/api/me/favorites')).body;

    expect(data[0]).toEqual({
      id: 20,
      slug: 'marque-a-senior',
      name: 'Senior',
      brand: { name: 'Marque A', slug: 'marque-a' },
      productLine: { name: 'Essentielle', slug: 'essentielle' },
      withdrawn: true,
      bestPrice: null,
      addedAt: expect.any(String),
    });
    expect(publicProductService.cards).toHaveBeenCalledWith([12]);
  });

  it('keeps the favourites of each member apart', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const other = await loggedIn('autre@exemple.fr');
    await put(member, 12);

    expect((await other.get('/api/me/favorites')).body.data).toEqual([]);
  });

  it('refuses a change sent from another site (CSRF)', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await member.put('/api/me/favorites/12').set('Origin', 'https://autre-site.example');

    expect(response.status).toBe(403);
    expect(favoriteRepository.rows).toEqual([]);
  });
});
