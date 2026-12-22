import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { SESSION_COOKIE } from '../src/auth/sessions.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';
const passwordService = new PasswordService();

let app;
let userRepository;

beforeEach(async () => {
  userRepository = new FakeUserRepository();
  await userRepository.create({
    email: 'membre@exemple.fr',
    passwordHash: await passwordService.hash(PASSWORD),
    privacyAcceptedAt: new Date(),
  });
  const authService = new AuthService({ userRepository, passwordService });
  app = createApp({ config, authService, logger: { error: vi.fn() } });
});

/** Request sent from the application. */
const post = (agent, path, body) => agent.post(path).set('Origin', config.appOrigin).send(body);
const login = (agent, body) => post(agent, '/api/auth/login', body);
const sessionCookie = (response) =>
  response.headers['set-cookie']?.find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`));

describe('POST /api/auth/login', () => {
  it('logs the member in with the right credentials, whatever the case of the address', async () => {
    const agent = request.agent(app);

    const response = await login(agent, { email: ' Membre@Exemple.fr', password: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: { id: 1, email: 'membre@exemple.fr', role: 'member' } });
    expect(sessionCookie(response)).toMatch(/HttpOnly/);
    expect((await agent.get('/api/auth/me')).body.data.email).toBe('membre@exemple.fr');
  });

  it('records the date of a successful login, not of a failed one (issue #134)', async () => {
    const [member] = userRepository.users;

    await login(request.agent(app), { email: 'membre@exemple.fr', password: 'Mauvais-mot-2026' });
    expect(member.lastLoginAt).toBeNull();

    await login(request.agent(app), { email: 'membre@exemple.fr', password: PASSWORD });
    expect(member.lastLoginAt).toBeInstanceOf(Date);
  });

  it('gives the same answer for a wrong password and for an unknown address', async () => {
    const wrongPassword = await login(request(app), { email: 'membre@exemple.fr', password: 'Croquettes-2027' });
    const unknownEmail = await login(request(app), { email: 'inconnu@exemple.fr', password: PASSWORD });

    for (const response of [wrongPassword, unknownEmail]) {
      expect(response.status).toBe(401);
      expect(response.body).toEqual({
        type: 'about:blank',
        title: 'Unauthorized',
        status: 401,
        code: 'INVALID_CREDENTIALS',
        detail: 'Invalid email address or password.',
      });
      expect(sessionCookie(response)).toBeUndefined();
    }
  });

  it('checks a hash even for an unknown address (similar response time)', async () => {
    const verify = vi.spyOn(passwordService, 'verify');

    await login(request(app), { email: 'inconnu@exemple.fr', password: PASSWORD });

    expect(verify).toHaveBeenCalledOnce();
    verify.mockRestore();
  });

  it('gives a new session id at login', async () => {
    const agent = request.agent(app);
    const first = sessionCookie(await login(agent, { email: 'membre@exemple.fr', password: PASSWORD }));
    const second = sessionCookie(await login(agent, { email: 'membre@exemple.fr', password: PASSWORD }));

    expect(second.split(';')[0]).not.toBe(first.split(';')[0]);
  });

  it('accepts a password that does not meet the current rule (older account)', async () => {
    await userRepository.create({
      email: 'ancien@exemple.fr',
      passwordHash: await passwordService.hash('motdepasse'),
      privacyAcceptedAt: new Date(),
    });

    const response = await login(request(app), { email: 'ancien@exemple.fr', password: 'motdepasse' });

    expect(response.status).toBe(200);
  });

  it('replaces a hash made with older settings', async () => {
    const weaker = new PasswordService({ options: { type: 2, memoryCost: 8192, timeCost: 1, parallelism: 1 } });
    userRepository.users[0].passwordHash = await weaker.hash(PASSWORD);

    await login(request(app), { email: 'membre@exemple.fr', password: PASSWORD });

    expect(userRepository.users[0].passwordHash).toMatch(/m=19456,t=2,p=1/);
  });

  it('refuses an invalid request with the list of fields', async () => {
    const response = await login(request(app), { email: 'pas-un-email' });

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error) => error.field)).toEqual(['email', 'password']);
  });

  it('blocks after 10 failures in 15 minutes for the same address, successful logins not counted', async () => {
    const statuses = [];
    await login(request(app), { email: 'membre@exemple.fr', password: PASSWORD });
    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await login(request(app), { email: 'MEMBRE@exemple.fr', password: 'Mauvais-mot-2026' });
      statuses.push(response.status);
    }
    const otherAddress = await login(request(app), { email: 'autre@exemple.fr', password: PASSWORD });

    expect(statuses.slice(0, 10).every((status) => status === 401)).toBe(true);
    expect(statuses[10]).toBe(429);
    expect(otherAddress.status).toBe(401);
  });
});

describe('POST /api/auth/logout', () => {
  it('closes the session: the member area is no longer accessible with the old cookie', async () => {
    const loginResponse = await login(request(app), { email: 'membre@exemple.fr', password: PASSWORD });
    const cookie = sessionCookie(loginResponse).split(';')[0];

    const logout = await request(app).post('/api/auth/logout').set('Origin', config.appOrigin).set('Cookie', cookie);
    const me = await request(app).get('/api/auth/me').set('Cookie', cookie);

    expect(logout.status).toBe(204);
    expect(sessionCookie(logout)).toMatch(/Expires=Thu, 01 Jan 1970/);
    expect(me.status).toBe(401);
  });

  it('answers 401 without session', async () => {
    const response = await request(app).post('/api/auth/logout').set('Origin', config.appOrigin);

    expect(response.status).toBe(401);
  });

  it('refuses a logout requested by another site (403)', async () => {
    const response = await request(app).post('/api/auth/logout').set('Origin', 'https://evil.example');

    expect(response.status).toBe(403);
  });
});
