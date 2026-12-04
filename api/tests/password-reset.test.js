import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { SESSION_COOKIE } from '../src/auth/sessions.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { hashResetToken, PasswordResetService } from '../src/services/PasswordResetService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakePasswordResetTokenRepository } from './helpers/FakePasswordResetTokenRepository.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const OLD_PASSWORD = 'Croquettes-2026';
const NEW_PASSWORD = 'Nouvelles-Croquettes-2027';
const passwordService = new PasswordService();

let app;
let users;
let tokens;
let emails;
let sessions;
let clock;

beforeEach(async () => {
  users = new FakeUserRepository();
  await users.create({
    email: 'membre@exemple.fr',
    passwordHash: await passwordService.hash(OLD_PASSWORD),
    privacyAcceptedAt: new Date(),
  });
  tokens = new FakePasswordResetTokenRepository();
  emails = [];
  sessions = { destroyAllForUser: vi.fn(async () => 2) };
  clock = { now: new Date('2026-12-04T10:00:00Z') };

  const passwordResetService = new PasswordResetService({
    userRepository: users,
    tokenRepository: tokens,
    passwordService,
    emailService: { send: async (message) => emails.push(message) },
    sessions,
    runInTransaction: (work) => work(undefined),
    appOrigin: config.appOrigin,
    now: () => clock.now,
  });
  const authService = new AuthService({ userRepository: users, passwordService });
  app = createApp({ config, authService, passwordResetService, logger: { error: vi.fn() } });
});

const post = (agent, path, body) => agent.post(path).set('Origin', config.appOrigin).send(body);
const requestReset = (email) => post(request(app), '/api/auth/password-reset', { email });
const verify = (token) => post(request(app), '/api/auth/password-reset/verify', { token });
const confirm = (token, password = NEW_PASSWORD) =>
  post(request(app), '/api/auth/password-reset/confirm', { token, password });

/** Waits for the work done after the response (token and email). */
async function waitForEmails(count) {
  for (let attempt = 0; attempt < 50 && emails.length < count; attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10));
  }
  return emails;
}

/** Token contained in the link of an email. */
const tokenOf = (email) => email.text.match(/#jeton=([\w-]+)/)[1];

describe('POST /api/auth/password-reset (request)', () => {
  it('sends a link valid 1 hour to an existing account, and stores only the hash of the token', async () => {
    const response = await requestReset('Membre@Exemple.fr');
    const [email] = await waitForEmails(1);

    expect(response.status).toBe(202);
    expect(email.to).toBe('membre@exemple.fr');
    expect(email.text).toContain(`${config.appOrigin}/nouveau-mot-de-passe#jeton=`);
    const token = tokenOf(email);
    expect(token).toHaveLength(43);
    expect(tokens.tokens).toHaveLength(1);
    expect(tokens.tokens[0].tokenHash).toBe(hashResetToken(token));
    expect(tokens.tokens[0].tokenHash).not.toContain(token);
    expect(tokens.tokens[0].expiresAt).toEqual(new Date('2026-12-04T11:00:00Z'));
  });

  it('gives exactly the same answer for an unknown address, and sends nothing', async () => {
    const known = await requestReset('membre@exemple.fr');
    const unknown = await requestReset('inconnu@exemple.fr');
    await waitForEmails(2);

    expect(unknown.status).toBe(known.status);
    expect(unknown.text).toBe(known.text);
    expect(emails).toHaveLength(1);
  });

  it('makes the previous links unusable when a new request is made', async () => {
    await requestReset('membre@exemple.fr');
    await requestReset('membre@exemple.fr');
    const [first, second] = await waitForEmails(2);

    expect((await confirm(tokenOf(first))).body.code).toBe('INVALID_RESET_TOKEN');
    expect((await confirm(tokenOf(second))).status).toBe(204);
  });

  it('limits the requests to 5 per hour', async () => {
    const statuses = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      statuses.push((await requestReset('inconnu@exemple.fr')).status);
    }

    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
  });
});

describe('POST /api/auth/password-reset/confirm', () => {
  it('sets the new password, uses up the link and closes every session of the member', async () => {
    await requestReset('membre@exemple.fr');
    const token = tokenOf((await waitForEmails(1))[0]);

    const response = await confirm(token);

    expect(response.status).toBe(204);
    expect(await passwordService.verify(users.users[0].passwordHash, NEW_PASSWORD)).toBe(true);
    expect(await passwordService.verify(users.users[0].passwordHash, OLD_PASSWORD)).toBe(false);
    expect(sessions.destroyAllForUser).toHaveBeenCalledWith(1);
    expect((await confirm(token)).body.code).toBe('INVALID_RESET_TOKEN');
  });

  it('refuses a link older than 1 hour', async () => {
    await requestReset('membre@exemple.fr');
    const token = tokenOf((await waitForEmails(1))[0]);
    clock.now = new Date('2026-12-04T11:00:01Z');

    const response = await confirm(token);

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'INVALID_RESET_TOKEN', title: 'Invalid reset link' });
  });

  it.each(['inconnu', 'x'.repeat(43)])('refuses an unknown or malformed token (%s)', async (token) => {
    expect((await confirm(token)).body.code).toBe('INVALID_RESET_TOKEN');
  });

  it('refuses a new password that does not meet rule RG-15, without using up the link', async () => {
    await requestReset('membre@exemple.fr');
    const token = tokenOf((await waitForEmails(1))[0]);

    const weak = await confirm(token, 'court');

    expect(weak.status).toBe(400);
    expect(weak.body.code).toBe('VALIDATION_ERROR');
    expect((await confirm(token)).status).toBe(204);
  });

  it('logs out the member who resets their own password while logged in', async () => {
    const agent = request.agent(app);
    await post(agent, '/api/auth/login', { email: 'membre@exemple.fr', password: OLD_PASSWORD });
    await requestReset('membre@exemple.fr');
    const token = tokenOf((await waitForEmails(1))[0]);

    const response = await post(agent, '/api/auth/password-reset/confirm', { token, password: NEW_PASSWORD });

    const cookie = response.headers['set-cookie']?.find((value) => value.startsWith(`${SESSION_COOKIE}=`));
    expect(cookie).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect((await agent.get('/api/auth/me')).status).toBe(401);
  });
});

describe('POST /api/auth/password-reset/verify', () => {
  it('accepts a valid link without using it up', async () => {
    await requestReset('membre@exemple.fr');
    const token = tokenOf((await waitForEmails(1))[0]);

    expect((await verify(token)).status).toBe(204);
    expect((await verify(token)).status).toBe(204);
    expect((await confirm(token)).status).toBe(204);
  });

  it('refuses a link already used, expired or unknown', async () => {
    await requestReset('membre@exemple.fr');
    const used = tokenOf((await waitForEmails(1))[0]);
    await confirm(used);
    await requestReset('membre@exemple.fr');
    const expired = tokenOf((await waitForEmails(2))[1]);
    clock.now = new Date('2026-12-04T11:00:01Z');

    for (const token of [used, expired, 'inconnu']) {
      const response = await verify(token);
      expect(response.status).toBe(400);
      expect(response.body.code).toBe('INVALID_RESET_TOKEN');
    }
  });

  it('shares its limit with the confirmation (10 per 15 minutes)', async () => {
    const statuses = [];
    for (let attempt = 0; attempt < 6; attempt += 1) {
      statuses.push((await verify('inconnu')).status, (await confirm('inconnu')).status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 400)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
  });
});
