import request from 'supertest';
import { Op } from 'sequelize';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { UserAccount } = models;
const suffix = Date.now();
const address = (name) => `${name}-${suffix}@exemple.test`;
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

let member;

beforeAll(async () => {
  await authService.register({ email: address('membre'), password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: address('autre'), password: PASSWORD, privacyAccepted: true });
  member = request.agent(app);
  await member
    .post('/api/auth/login')
    .set('Origin', config.appOrigin)
    .send({ email: address('membre'), password: PASSWORD });
});

afterAll(async () => {
  await UserAccount.destroy({ where: { email: { [Op.endsWith]: `-${suffix}@exemple.test` } } });
  await databases.close();
});

const change = (body) => member.put('/api/me/email').set('Origin', config.appOrigin).send(body);

describe('Change of the email address with the MySQL database (US-23)', () => {
  it('refuses the address of another account, whatever its case (unique index)', async () => {
    const response = await change({ email: address('AUTRE'), currentPassword: PASSWORD });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_USED');
  });

  it('stores the new address, and keeps the session and the password', async () => {
    const response = await change({ email: address('nouvelle'), currentPassword: PASSWORD });

    expect(response.status).toBe(200);
    expect(await UserAccount.count({ where: { email: address('nouvelle') } })).toBe(1);
    expect((await member.get('/api/auth/me')).body.data.email).toBe(address('nouvelle'));
    await expect(authService.authenticate({ email: address('nouvelle'), password: PASSWORD })).resolves.toMatchObject({
      role: 'member',
    });
  });
});
