import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { PasswordResetTokenRepository } from '../../src/repositories/PasswordResetTokenRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { hashResetToken, PasswordResetService } from '../../src/services/PasswordResetService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models, sequelize } = databases;
const email = `reinitialisation-${Date.now()}@exemple.test`;
const OLD_PASSWORD = 'Croquettes-2026';
const NEW_PASSWORD = 'Nouvelles-Croquettes-2027';
const passwordService = new PasswordService();
const userRepository = new UserRepository({ models });
const sessionStore = new SessionStore({ models, ttlMs: config.session.ttlMs });
const emails = [];

const app = createApp({
  config,
  authService: new AuthService({ userRepository, passwordService }),
  passwordResetService: new PasswordResetService({
    userRepository,
    tokenRepository: new PasswordResetTokenRepository({ models }),
    passwordService,
    // Emails are kept in memory here (Mailpit is tested by email.test.js).
    emailService: { send: async (message) => emails.push(message) },
    sessions: sessionStore,
    runInTransaction: (work) => sequelize.transaction(work),
    appOrigin: config.appOrigin,
  }),
  sessionStore,
  logger: { error: vi.fn() },
});

let user;

beforeAll(async () => {
  user = await models.UserAccount.create({
    email,
    passwordHash: await passwordService.hash(OLD_PASSWORD),
    privacyAcceptedAt: new Date(),
  });
});

afterAll(async () => {
  // Tokens and sessions of the account are deleted with it (ON DELETE CASCADE).
  await user?.destroy();
  await databases.close();
});

const post = (agent, path, body) => agent.post(path).set('Origin', config.appOrigin).send(body);

/** Requests a link and returns the token of the email, once it has been sent. */
async function requestToken() {
  const before = emails.length;
  await post(request(app), '/api/auth/password-reset', { email });
  for (let attempt = 0; attempt < 100 && emails.length === before; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  return emails.at(-1).text.match(/#jeton=([\w-]+)/)[1];
}

describe('Password reset with the MySQL database (US-25)', () => {
  it('stores the SHA-256 hash of the token, valid 1 hour, and keeps a single unused link', async () => {
    await requestToken();
    const token = await requestToken();

    const rows = await models.PasswordResetToken.findAll({ where: { userAccountId: user.id } });
    expect(rows).toHaveLength(1);
    expect(rows[0].tokenHash).toBe(hashResetToken(token));
    const validityMs = rows[0].expiresAt.getTime() - Date.now();
    expect(validityMs).toBeGreaterThan(59 * 60 * 1000);
    expect(validityMs).toBeLessThanOrEqual(60 * 60 * 1000);
  });

  it('replaces the password, uses up the token and closes every session of the member', async () => {
    const member = request.agent(app);
    await post(member, '/api/auth/login', { email, password: OLD_PASSWORD });
    expect(await models.Session.count({ where: { userAccountId: user.id } })).toBe(1);
    const token = await requestToken();

    const response = await post(request(app), '/api/auth/password-reset/confirm', { token, password: NEW_PASSWORD });

    expect(response.status).toBe(204);
    const row = await models.PasswordResetToken.findOne({ where: { tokenHash: hashResetToken(token) } });
    expect(row.usedAt).toBeInstanceOf(Date);
    expect(await models.Session.count({ where: { userAccountId: user.id } })).toBe(0);
    expect((await member.get('/api/auth/me')).status).toBe(401);
    expect((await post(request(app), '/api/auth/login', { email, password: NEW_PASSWORD })).status).toBe(200);
  });

  it('checks a link when its page opens: valid before use, refused after', async () => {
    const token = await requestToken();
    const verify = () => post(request(app), '/api/auth/password-reset/verify', { token });

    expect((await verify()).status).toBe(204);
    await post(request(app), '/api/auth/password-reset/confirm', { token, password: 'Verification-2028!' });
    expect((await verify()).body.code).toBe('INVALID_RESET_TOKEN');
  });

  it('lets only one of two simultaneous uses of the same link succeed', async () => {
    const token = await requestToken();

    const responses = await Promise.all([
      post(request(app), '/api/auth/password-reset/confirm', { token, password: 'Premier-mot-2028' }),
      post(request(app), '/api/auth/password-reset/confirm', { token, password: 'Second-mot-2028!' }),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([204, 400]);
  });
});
