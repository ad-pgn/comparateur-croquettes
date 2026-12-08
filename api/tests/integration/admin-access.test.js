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
const suffix = Date.now();
const adminEmail = `admin-${suffix}@exemple.test`;
const memberEmail = `membre-${suffix}@exemple.test`;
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

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  await authService.register({ email: memberEmail, password: PASSWORD, privacyAccepted: true });
});

afterAll(async () => {
  await models.UserAccount.destroy({ where: { email: [adminEmail, memberEmail] } });
  await databases.close();
});

/** Agent logged in with the given account; its session is stored in MySQL. */
async function loggedIn(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

describe('Access to the back office with the MySQL database (US-15)', () => {
  it('reads the role stored with the session: 404 (unknown address) for the administrator, 403 for the member, 401 without session', async () => {
    const admin = await loggedIn(adminEmail);
    const member = await loggedIn(memberEmail);

    expect((await admin.get('/api/admin/section-inconnue')).status).toBe(404);
    expect((await member.get('/api/admin/products')).status).toBe(403);
    expect((await request(app).get('/api/admin/products')).status).toBe(401);
  });
});
