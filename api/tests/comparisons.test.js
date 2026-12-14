import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { ComparisonService } from '../src/services/ComparisonService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';
/** Published products of the catalogue; 20 is archived. */
const PUBLISHED = [12, 15, 21, 30];

/** Comparisons kept in memory. */
class FakeComparisonRepository {
  saved = [];

  async publishedAmong(ids) {
    return ids.filter((id) => PUBLISHED.includes(id));
  }

  async create(userAccountId, { name, productIds }) {
    const comparison = { id: this.saved.length + 1, name, userAccountId, productIds, createdAt: new Date() };
    this.saved.push(comparison);
    return comparison;
  }

  async listOf(userAccountId) {
    return this.saved
      .filter((comparison) => comparison.userAccountId === userAccountId)
      .toReversed()
      .map(({ id, name, createdAt, productIds }) => ({
        id,
        name,
        createdAt,
        items: productIds.map((productId, index) => ({
          displayOrder: index + 1,
          product: {
            id: productId,
            slug: `produit-${productId}`,
            name: `Produit ${productId}`,
            // Product 21 has been archived since the saving.
            status: productId === 21 ? 'archived' : 'published',
            productLine: { name: 'Essentielle', brand: { name: 'Marque A' } },
          },
        })),
      }));
  }

  async remove(userAccountId, id) {
    const before = this.saved.length;
    this.saved = this.saved.filter(
      (comparison) => !(comparison.id === id && comparison.userAccountId === userAccountId),
    );
    return this.saved.length < before;
  }
}

let app;
let comparisonRepository;

beforeEach(async () => {
  const authService = new AuthService({
    userRepository: new FakeUserRepository(),
    passwordService: new PasswordService(),
  });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: 'autre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  comparisonRepository = new FakeComparisonRepository();
  const comparisonService = new ComparisonService({ comparisonRepository });
  app = createApp({ config, authService, comparisonService, logger: { error: vi.fn() } });
});

async function loggedIn(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

const save = (agent, body) => agent.post('/api/me/comparisons').set('Origin', config.appOrigin).send(body);

describe('Saving a comparison (US-12, RG-13)', () => {
  it('saves a name and 2 to 4 products, in their order, for the member of the session', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await save(member, { name: '  Pour Filou  ', productIds: [15, 12, 21] });

    expect(response.status).toBe(201);
    expect(response.body.data).toEqual({
      id: 1,
      name: 'Pour Filou',
      productIds: [15, 12, 21],
      createdAt: expect.any(String),
    });
    expect(comparisonRepository.saved[0]).toMatchObject({
      userAccountId: expect.any(Number),
      productIds: [15, 12, 21],
    });
  });

  it('requires a name and 2 to 4 different products', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const cases = [
      [{ name: '   ', productIds: [12, 15] }, 'name'],
      [{ name: 'x'.repeat(101), productIds: [12, 15] }, 'name'],
      [{ name: 'Pour Filou', productIds: [12] }, 'productIds'],
      [{ name: 'Pour Filou', productIds: [12, 15, 21, 30, 31] }, 'productIds'],
      [{ name: 'Pour Filou', productIds: [12, 12] }, 'productIds'],
      [{ name: 'Pour Filou', productIds: ['12', '15'] }, 'productIds.0'],
    ];

    for (const [body, field] of cases) {
      const response = await save(member, body);
      expect(response.status).toBe(400);
      expect(response.body.errors[0].field).toBe(field);
    }
    // Unknown fields are refused, e.g. the member of someone else.
    expect((await save(member, { name: 'Pour Filou', productIds: [12, 15], userAccountId: 2 })).status).toBe(400);
    expect(comparisonRepository.saved).toEqual([]);
  });

  it('refuses a product that is not published', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await save(member, { name: 'Pour Filou', productIds: [12, 20, 99] });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'productIds', message: 'Not published or unknown: 20, 99.' }]);
  });

  it('is for members only: 401 for a visitor, 403 for an administrator', async () => {
    const body = { name: 'Pour Filou', productIds: [12, 15] };

    expect((await save(request(app), body)).status).toBe(401);
    expect((await save(await loggedIn('admin@exemple.fr'), body)).status).toBe(403);
  });
});

describe('Managing saved comparisons (US-13, RG-11)', () => {
  it('lists the comparisons of the member, the most recent first, with a withdrawn product flagged', async () => {
    const member = await loggedIn('membre@exemple.fr');
    await save(member, { name: 'Pour Filou', productIds: [15, 12] });
    await save(member, { name: 'Pour Rex', productIds: [21, 30] });

    const response = await member.get('/api/me/comparisons');

    expect(response.status).toBe(200);
    expect(response.body.data.map((comparison) => comparison.name)).toEqual(['Pour Rex', 'Pour Filou']);
    expect(response.body.data[0].products).toEqual([
      {
        id: 21,
        slug: 'produit-21',
        name: 'Produit 21',
        brand: { name: 'Marque A' },
        productLine: { name: 'Essentielle' },
        withdrawn: true,
      },
      expect.objectContaining({ id: 30, withdrawn: false }),
    ]);
  });

  it('deletes a comparison of the member, and answers 404 for the comparison of someone else', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const other = await loggedIn('autre@exemple.fr');
    const { id } = (await save(member, { name: 'Pour Filou', productIds: [15, 12] })).body.data;
    const remove = (agent, comparisonId) =>
      agent.delete(`/api/me/comparisons/${comparisonId}`).set('Origin', config.appOrigin);

    // Its existence is not revealed to another member.
    expect((await remove(other, id)).status).toBe(404);
    expect((await other.get('/api/me/comparisons')).body.data).toEqual([]);
    expect((await remove(member, id)).status).toBe(204);
    expect((await remove(member, id)).status).toBe(404);
    expect((await remove(member, 'abc')).status).toBe(400);
    expect(comparisonRepository.saved).toEqual([]);
  });
});
