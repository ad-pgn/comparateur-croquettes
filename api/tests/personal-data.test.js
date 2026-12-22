import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { PersonalDataService } from '../src/services/PersonalDataService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';
/** Late evening in France: the file is named after the day in France, not in UTC. */
const NOW = new Date('2026-12-14T23:30:00.000Z');
const CREATED = new Date('2026-11-02T09:00:00.000Z');

const product = (id, name, status = 'published') => ({
  id,
  slug: `produit-${id}`,
  name,
  status,
  productLine: { name: 'Essentielle', slug: 'essentielle', brand: { name: 'Marque A', slug: 'marque-a' } },
});

/** Data of the account, from the accounts of the fake user repository. */
class FakePersonalDataRepository {
  constructor(userRepository) {
    this.userRepository = userRepository;
  }

  async account(id) {
    const user = this.userRepository.users.find((candidate) => candidate.id === id);
    return (
      user && {
        email: user.email,
        role: user.role,
        createdAt: CREATED,
        privacyAcceptedAt: user.privacyAcceptedAt,
        lastLoginAt: user.lastLoginAt,
      }
    );
  }

  async namesOf(ids) {
    const known = { lifeStage: { 2: 'Adulte' }, ingredient: { 14: 'Poulet' }, brand: {} };
    return Object.fromEntries(
      Object.keys(ids).map((kind) => [
        kind,
        new Map(ids[kind].filter((id) => known[kind]?.[id]).map((id) => [id, known[kind][id]])),
      ]),
    );
  }

  async constituents() {
    return new Map([['protein', { name: 'Protéines brutes', unit: '%' }]]);
  }
}

/** Repository that only gives the rows of the member 1. */
const rowsOfMember1 = (rows) => ({ listOf: async (userAccountId) => (userAccountId === 1 ? rows : []) });

let app;

beforeEach(async () => {
  const userRepository = new FakeUserRepository();
  const authService = new AuthService({ userRepository, passwordService: new PasswordService() });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: 'autre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  const personalDataService = new PersonalDataService({
    personalDataRepository: new FakePersonalDataRepository(userRepository),
    favoriteRepository: rowsOfMember1([
      { productId: 12, addedAt: new Date('2026-12-01T10:00:00.000Z'), product: product(12, 'Adulte poulet') },
    ]),
    comparisonRepository: rowsOfMember1([
      {
        id: 4,
        name: 'Pour Filou',
        createdAt: new Date('2026-12-02T10:00:00.000Z'),
        items: [
          { displayOrder: 1, product: product(12, 'Adulte poulet') },
          { displayOrder: 2, product: product(21, 'Senior', 'archived') },
        ],
      },
    ]),
    savedSearchRepository: rowsOfMember1([
      {
        id: 7,
        name: 'Sans poulet',
        createdAt: new Date('2026-12-03T10:00:00.000Z'),
        // Brand 99 no longer exists: it is left out of the file.
        criteria: { q: 'adulte', lifeStage: '2', brand: '99', excludeIngredients: '14', range: ['protein:25:'] },
      },
    ]),
    appOrigin: config.appOrigin,
    now: () => NOW,
  });
  app = createApp({ config, authService, personalDataService, logger: { error: vi.fn() } });
});

async function loggedIn(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

/** Every key of a JSON document, at any depth. */
function keysOf(value) {
  if (Array.isArray(value)) {
    return value.flatMap(keysOf);
  }
  if (value && typeof value === 'object') {
    return Object.entries(value).flatMap(([key, item]) => [key, ...keysOf(item)]);
  }
  return [];
}

describe('Export of the personal data (US-C5)', () => {
  it('gives every piece of data of the account, as a JSON file that is not cached', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await member.get('/api/me/export');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/^application\/json/);
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename=mes-donnees-comparateur-croquettes-2026-12-15.json',
    );
    expect(response.headers['cache-control']).toBe('no-store');
    const sheet = (id) => `${config.appOrigin}/croquettes/produit-${id}`;
    expect(response.body).toEqual({
      exportedAt: '2026-12-14T23:30:00.000Z',
      service: { name: 'comparateur-croquettes', url: config.appOrigin },
      account: {
        email: 'membre@exemple.fr',
        role: 'member',
        createdAt: '2026-11-02T09:00:00.000Z',
        privacyAcceptedAt: expect.any(String),
        lastLoginAt: expect.any(String),
      },
      favorites: [
        {
          product: 'Adulte poulet',
          brand: 'Marque A',
          productLine: 'Essentielle',
          url: sheet(12),
          withdrawn: false,
          addedAt: '2026-12-01T10:00:00.000Z',
        },
      ],
      comparisons: [
        {
          name: 'Pour Filou',
          savedAt: '2026-12-02T10:00:00.000Z',
          products: [
            {
              product: 'Adulte poulet',
              brand: 'Marque A',
              productLine: 'Essentielle',
              url: sheet(12),
              withdrawn: false,
            },
            // Archived since the saving (RG-11): flagged, without address.
            { product: 'Senior', brand: 'Marque A', productLine: 'Essentielle', url: null, withdrawn: true },
          ],
        },
      ],
      savedSearches: [
        {
          name: 'Sans poulet',
          savedAt: '2026-12-03T10:00:00.000Z',
          criteria: {
            text: 'adulte',
            lifeStages: ['Adulte'],
            excludedIngredients: ['Poulet'],
            ranges: [{ constituent: 'Protéines brutes', min: 25, max: null, unit: '%' }],
            sort: 'name',
          },
        },
      ],
    });
  });

  it('leaves out the password hash, the sessions and every internal id', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const { body, text } = await member.get('/api/me/export');

    expect(keysOf(body).filter((key) => /id$/i.test(key) || /password|session|token/i.test(key))).toEqual([]);
    expect(text).not.toMatch(/argon2/);
  });

  it('gives the data of the member of the session only', async () => {
    const other = await loggedIn('autre@exemple.fr');

    const { body } = await other.get('/api/me/export');

    expect(body.account.email).toBe('autre@exemple.fr');
    expect([body.favorites, body.comparisons, body.savedSearches]).toEqual([[], [], []]);
    // No member can be chosen in the request.
    expect((await other.get('/api/me/export?userAccountId=1')).status).toBe(400);
  });

  it('is for members only: 401 for a visitor, 403 for an administrator', async () => {
    expect((await request(app).get('/api/me/export')).status).toBe(401);
    expect((await (await loggedIn('admin@exemple.fr')).get('/api/me/export')).status).toBe(403);
  });

  it('limits repeated exports: 429 after 10 in an hour', async () => {
    const member = await loggedIn('membre@exemple.fr');
    for (let index = 0; index < 10; index += 1) {
      expect((await member.get('/api/me/export')).status).toBe(200);
    }

    const response = await member.get('/api/me/export');

    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBeDefined();
  });
});
