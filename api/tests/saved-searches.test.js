import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { SAVED_SEARCH_MAX, SavedSearchService } from '../src/services/SavedSearchService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';

/** Searches kept in memory. */
class FakeSavedSearchRepository {
  saved = [];

  async createWithin(userAccountId, { name, criteria }, max) {
    if (this.saved.filter((search) => search.userAccountId === userAccountId).length >= max) {
      return null;
    }
    const search = { id: this.saved.length + 1, name, criteria, userAccountId, createdAt: new Date() };
    this.saved.push(search);
    return search;
  }

  async listOf(userAccountId) {
    return this.saved.filter((search) => search.userAccountId === userAccountId).toReversed();
  }

  async remove(userAccountId, id) {
    const before = this.saved.length;
    this.saved = this.saved.filter((search) => !(search.id === id && search.userAccountId === userAccountId));
    return this.saved.length < before;
  }
}

let app;
let savedSearchRepository;

beforeEach(async () => {
  const authService = new AuthService({
    userRepository: new FakeUserRepository(),
    passwordService: new PasswordService(),
  });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: 'autre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  savedSearchRepository = new FakeSavedSearchRepository();
  const savedSearchService = new SavedSearchService({ savedSearchRepository });
  app = createApp({ config, authService, savedSearchService, logger: { error: vi.fn() } });
});

async function loggedIn(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

const save = (agent, body) => agent.post('/api/me/searches').set('Origin', config.appOrigin).send(body);
const salmon = { q: 'saumon', lifeStage: '2', excludeIngredients: '14', sort: '-pricePerKg' };

describe('Saving a search (US-C1)', () => {
  it('saves a name and the criteria of the search, without the empty ones, for the member of the session', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const saved = await save(member, {
      name: '  Pour Filou  ',
      criteria: { q: '  saumon ', lifeStage: '2', range: ['protein:25:30'], brand: '3,7' },
    });
    expect(saved.status).toBe(201);
    expect(saved.body.data).toEqual({
      id: 1,
      name: 'Pour Filou',
      criteria: { q: 'saumon', lifeStage: '2', range: ['protein:25:30'], brand: '3,7' },
      createdAt: expect.any(String),
    });
    expect(savedSearchRepository.saved[0].userAccountId).toEqual(expect.any(Number));
    // An empty text is no search: only the filter is kept.
    expect((await save(member, { name: 'Marques', criteria: { q: ' ', brand: '3' } })).body.data.criteria).toEqual({
      brand: '3',
    });
  });

  it('checks the criteria with the rules of the search itself', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const cases = [
      [{ name: '   ', criteria: salmon }, 'name'],
      [{ name: 'x'.repeat(101), criteria: salmon }, 'name'],
      [{ name: 'Tri', criteria: { sort: 'pricePerKg' } }, 'criteria'],
      [{ name: 'Vide', criteria: {} }, 'criteria'],
      [{ name: 'Texte', criteria: 'q=saumon' }, 'criteria'],
      [{ name: 'Court', criteria: { q: 's' } }, 'criteria.q'],
      [{ name: 'Page', criteria: { q: 'saumon', page: '2' } }, 'criteria.page'],
      [{ name: 'Inconnu', criteria: { q: 'saumon', color: 'red' } }, 'criteria.color'],
      [{ name: 'Marque', criteria: { brand: 'abc' } }, 'criteria.brand'],
      [{ name: 'Nombre', criteria: { brand: 3 } }, 'criteria.brand'],
      [{ name: 'Fourchette', criteria: { range: ['protein:30:25'] } }, 'criteria.range.0'],
      [{ name: 'Tri', criteria: { q: 'saumon', sort: 'random' } }, 'criteria.sort'],
    ];

    for (const [body, field] of cases) {
      const response = await save(member, body);
      expect(response.status, JSON.stringify(body)).toBe(400);
      expect(response.body.errors[0].field).toBe(field);
    }
    // Unknown fields are refused, e.g. the member of someone else.
    expect((await save(member, { name: 'Pour Filou', criteria: salmon, userAccountId: 2 })).status).toBe(400);
    expect(savedSearchRepository.saved).toEqual([]);
  });

  it(`keeps at most ${SAVED_SEARCH_MAX} searches for a member`, async () => {
    const member = await loggedIn('membre@exemple.fr');
    for (let index = 1; index <= SAVED_SEARCH_MAX; index += 1) {
      expect((await save(member, { name: `Recherche ${index}`, criteria: salmon })).status).toBe(201);
    }

    const response = await save(member, { name: 'Une de trop', criteria: salmon });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('SAVED_SEARCH_LIMIT');
    // The limit is per member.
    expect((await save(await loggedIn('autre@exemple.fr'), { name: 'Pour Rex', criteria: salmon })).status).toBe(201);
  });

  it('is for members only: 401 for a visitor, 403 for an administrator', async () => {
    const body = { name: 'Pour Filou', criteria: salmon };

    expect((await save(request(app), body)).status).toBe(401);
    expect((await save(await loggedIn('admin@exemple.fr'), body)).status).toBe(403);
    expect((await request(app).get('/api/me/searches')).status).toBe(401);
  });
});

describe('Managing saved searches (US-C1)', () => {
  it('lists the searches of the member only, the most recent first', async () => {
    const member = await loggedIn('membre@exemple.fr');
    await save(member, { name: 'Pour Filou', criteria: salmon });
    await save(member, { name: 'Pour Rex', criteria: { brand: '3' } });
    await save(await loggedIn('autre@exemple.fr'), { name: 'Autre', criteria: salmon });

    const response = await member.get('/api/me/searches');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { id: 2, name: 'Pour Rex', criteria: { brand: '3' }, createdAt: expect.any(String) },
      { id: 1, name: 'Pour Filou', criteria: salmon, createdAt: expect.any(String) },
    ]);
    expect((await member.get('/api/me/searches?page=2')).status).toBe(400);
  });

  it('deletes a search of the member, and answers 404 for the search of someone else', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const other = await loggedIn('autre@exemple.fr');
    const { id } = (await save(member, { name: 'Pour Filou', criteria: salmon })).body.data;
    const remove = (agent, searchId) => agent.delete(`/api/me/searches/${searchId}`).set('Origin', config.appOrigin);

    // Its existence is not revealed to another member.
    expect((await remove(other, id)).status).toBe(404);
    expect((await remove(member, id)).status).toBe(204);
    expect((await remove(member, id)).status).toBe(404);
    expect((await remove(member, 'abc')).status).toBe(400);
    expect(savedSearchRepository.saved).toEqual([]);
  });
});
