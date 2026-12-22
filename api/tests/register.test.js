import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { SESSION_COOKIE } from '../src/auth/sessions.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';

/** Application with a real AuthService and an in-memory repository. */
function buildApp() {
  const userRepository = new FakeUserRepository();
  const authService = new AuthService({
    userRepository,
    passwordService: new PasswordService(),
    now: () => new Date('2026-12-03T10:00:00Z'),
  });
  const app = createApp({ config, authService, logger: { error: vi.fn() } });
  return { app, userRepository };
}

/** Registration request sent from the application. */
const register = (agent, body) => agent.post('/api/auth/register').set('Origin', config.appOrigin).send(body);

const validBody = { email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true };

describe('POST /api/auth/register', () => {
  it('creates the account, logs the member in and returns the account without password', async () => {
    const { app, userRepository } = buildApp();
    const agent = request.agent(app);

    const response = await register(agent, validBody);

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe('/api/auth/me');
    expect(response.body).toEqual({ data: { id: 1, email: 'membre@exemple.fr', role: 'member' } });
    expect(response.headers['set-cookie'].join(';')).toContain(`${SESSION_COOKIE}=`);
    expect(JSON.stringify(response.body)).not.toContain(PASSWORD);

    const stored = userRepository.users[0];
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect(stored.privacyAcceptedAt).toEqual(new Date('2026-12-03T10:00:00Z'));
    // Logged in by the registration: the account counts as used from this day (issue #134).
    expect(stored.lastLoginAt).toEqual(new Date('2026-12-03T10:00:00Z'));

    const me = await agent.get('/api/auth/me');
    expect(me.status).toBe(200);
    expect(me.body.data.email).toBe('membre@exemple.fr');
  });

  it('stores the address in lower case, without surrounding spaces', async () => {
    const { app } = buildApp();

    const response = await register(request(app), { ...validBody, email: '  Membre@Exemple.FR ' });

    expect(response.body.data.email).toBe('membre@exemple.fr');
  });

  it('refuses an address already used, whatever its case (409 EMAIL_ALREADY_USED)', async () => {
    const { app } = buildApp();
    await register(request(app), validBody);

    const response = await register(request(app), { ...validBody, email: 'MEMBRE@exemple.fr' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('EMAIL_ALREADY_USED');
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  it('lists every invalid field: email, password rules and privacy policy', async () => {
    const { app, userRepository } = buildApp();

    const response = await register(request(app), { email: 'pas-un-email', password: 'court', privacyAccepted: false });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(new Set(response.body.errors.map((error) => error.field))).toEqual(
      new Set(['email', 'password', 'privacyAccepted']),
    );
    expect(userRepository.users).toHaveLength(0);
  });

  it('refuses an attempt to choose the role (unknown field)', async () => {
    const { app, userRepository } = buildApp();

    const response = await register(request(app), { ...validBody, role: 'admin' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([{ field: 'role', message: 'Unknown field.' }]);
    expect(userRepository.users).toHaveLength(0);
  });

  it('refuses a registration sent from another site (403)', async () => {
    const { app } = buildApp();

    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', 'https://evil.example')
      .send(validBody);

    expect(response.status).toBe(403);
  });
});

describe('GET /api/auth/me', () => {
  it('answers 401 without session', async () => {
    const { app } = buildApp();

    const response = await request(app).get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.body.code).toBe('UNAUTHORIZED');
  });

  it('closes the session of an account that no longer exists', async () => {
    const { app, userRepository } = buildApp();
    const agent = request.agent(app);
    await register(agent, validBody);
    userRepository.users = [];

    const response = await agent.get('/api/auth/me');

    expect(response.status).toBe(401);
    expect(response.headers['set-cookie'].join(';')).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});
