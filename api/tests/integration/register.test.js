import request from 'supertest';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const email = `inscription-${Date.now()}@exemple.test`;

const app = createApp({
  config,
  authService: new AuthService({
    userRepository: new UserRepository({ models }),
    passwordService: new PasswordService(),
  }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

const register = (body) =>
  request(app)
    .post('/api/auth/register')
    .set('Origin', config.appOrigin)
    .send({ password: 'Croquettes-2026', privacyAccepted: true, ...body });

afterAll(async () => {
  // Deleting the account also deletes its sessions (ON DELETE CASCADE).
  await models.UserAccount.destroy({ where: { email } });
  await databases.close();
});

describe('Registration with the MySQL database (US-09)', () => {
  it('stores the member with an Argon2id hash and opens a session in MySQL', async () => {
    const response = await register({ email: email.toUpperCase() });

    expect(response.status).toBe(201);
    const row = await models.UserAccount.scope('withPasswordHash').findOne({ where: { email } });
    expect(row.role).toBe('member');
    expect(row.passwordHash).toMatch(/^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
    expect(row.privacyAcceptedAt).toBeInstanceOf(Date);
    expect(await models.Session.count({ where: { userAccountId: row.id } })).toBe(1);
  });

  it('refuses the same address a second time (409)', async () => {
    const response = await register({ email });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_USED');
    expect(await models.UserAccount.count({ where: { email } })).toBe(1);
  });
});
