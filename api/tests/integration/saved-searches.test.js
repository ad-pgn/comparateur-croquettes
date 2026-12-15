import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { SavedSearchRepository } from '../../src/repositories/SavedSearchRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { SAVED_SEARCH_MAX, SavedSearchService } from '../../src/services/SavedSearchService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models, sequelize } = databases;
const { SavedSearch, UserAccount } = models;
const suffix = Date.now();
const memberEmail = `recherches-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const savedSearchRepository = new SavedSearchRepository({ sequelize, models });
const app = createApp({
  config,
  authService,
  savedSearchService: new SavedSearchService({ savedSearchRepository }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let user;
let member;

beforeAll(async () => {
  user = await authService.register({ email: memberEmail, password: PASSWORD, privacyAccepted: true });
  member = request.agent(app);
  await member.post('/api/auth/login').set('Origin', config.appOrigin).send({ email: memberEmail, password: PASSWORD });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email: memberEmail } });
  await databases.close();
});

const criteria = { q: 'saumon', lifeStage: '2', range: ['protein:25:30'], sort: '-pricePerKg' };

describe('Saved searches with the MySQL database (US-C1)', () => {
  it('stores the criteria as JSON for the member, and gives them back as they were saved', async () => {
    const response = await member
      .post('/api/me/searches')
      .set('Origin', config.appOrigin)
      .send({ name: 'Pour Filou', criteria });

    expect(response.status).toBe(201);
    const saved = await SavedSearch.findByPk(response.body.data.id);
    expect(saved).toMatchObject({ name: 'Pour Filou', userAccountId: user.id, criteria });
    const { data } = (await member.get('/api/me/searches')).body;
    expect(data).toEqual([{ id: saved.id, name: 'Pour Filou', criteria, createdAt: expect.any(String) }]);
  });

  it(`cannot pass ${SAVED_SEARCH_MAX} searches, even with saves sent at the same time`, async () => {
    const already = await SavedSearch.count({ where: { userAccountId: user.id } });
    const save = (index) =>
      savedSearchRepository.createWithin(user.id, { name: `Recherche ${index}`, criteria }, SAVED_SEARCH_MAX);

    // More saves than the free places, all at once: the lock of the account counts them one after the other.
    const results = await Promise.all(
      Array.from({ length: SAVED_SEARCH_MAX - already + 3 }, (_, index) => save(index)),
    );

    expect(results.filter((result) => result === null)).toHaveLength(3);
    expect(await SavedSearch.count({ where: { userAccountId: user.id } })).toBe(SAVED_SEARCH_MAX);
  });

  it('deletes a search of the member', async () => {
    const [first] = (await member.get('/api/me/searches')).body.data;

    const response = await member.delete(`/api/me/searches/${first.id}`).set('Origin', config.appOrigin);

    expect(response.status).toBe(204);
    expect(await SavedSearch.count({ where: { id: first.id } })).toBe(0);
  });
});
