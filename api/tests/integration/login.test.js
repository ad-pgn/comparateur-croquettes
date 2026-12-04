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
const email = `connexion-${Date.now()}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const passwordService = new PasswordService();

const app = createApp({
  config,
  authService: new AuthService({ userRepository: new UserRepository({ models }), passwordService }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let user;

beforeAll(async () => {
  user = await models.UserAccount.create({
    email,
    passwordHash: await passwordService.hash(PASSWORD),
    privacyAcceptedAt: new Date(),
  });
});

afterAll(async () => {
  await user?.destroy();
  await databases.close();
});

describe('Login and logout with the MySQL database (US-10)', () => {
  it('opens a session stored in MySQL, then deletes it at logout', async () => {
    const agent = request.agent(app);

    const login = await agent
      .post('/api/auth/login')
      .set('Origin', config.appOrigin)
      .send({ email, password: PASSWORD });
    const sessionsAfterLogin = await models.Session.count({ where: { userAccountId: user.id } });
    const logout = await agent.post('/api/auth/logout').set('Origin', config.appOrigin);
    const sessionsAfterLogout = await models.Session.count({ where: { userAccountId: user.id } });

    expect(login.status).toBe(200);
    expect(sessionsAfterLogin).toBe(1);
    expect(logout.status).toBe(204);
    expect(sessionsAfterLogout).toBe(0);
  });
});
