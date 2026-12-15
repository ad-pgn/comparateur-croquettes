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
const { UserAccount, Session } = models;
const email = `mot-de-passe-${Date.now()}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const NEW_PASSWORD = 'Gamelle-Pleine-2027!';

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

let user;

beforeAll(async () => {
  user = await authService.register({ email, password: PASSWORD, privacyAccepted: true });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email } });
  await databases.close();
});

async function loggedIn(password) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password });
  return { agent, status: response.status };
}

describe('Change of the password with the MySQL database (US-24, RG-21)', () => {
  it('stores the new hash, keeps one session with a new id, and deletes the others', async () => {
    const { agent } = await loggedIn(PASSWORD);
    await loggedIn(PASSWORD);
    const before = (await Session.findAll({ where: { userAccountId: user.id } })).map((row) => row.sessionId);
    expect(before).toHaveLength(2);

    const response = await agent
      .put('/api/me/password')
      .set('Origin', config.appOrigin)
      .send({ currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(204);
    const after = (await Session.findAll({ where: { userAccountId: user.id } })).map((row) => row.sessionId);
    expect(after).toHaveLength(1);
    expect(before).not.toContain(after[0]);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await loggedIn(NEW_PASSWORD)).status).toBe(200);
    expect((await loggedIn(PASSWORD)).status).toBe(401);
  });
});
