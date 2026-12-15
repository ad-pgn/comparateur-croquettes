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

let app;
let userRepository;

beforeEach(async () => {
  userRepository = new FakeUserRepository();
  const authService = new AuthService({ userRepository, passwordService: new PasswordService() });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.register({ email: 'autre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  app = createApp({ config, authService, logger: { error: vi.fn() } });
});

async function loggedIn(email) {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password: PASSWORD });
  return agent;
}

const remove = (agent, body) => agent.delete('/api/me').set('Origin', config.appOrigin).send(body);

describe('DELETE /api/me (US-14, RG-17)', () => {
  it('deletes the account confirmed with the password, and logs the member out everywhere', async () => {
    const member = await loggedIn('membre@exemple.fr');
    const otherDevice = await loggedIn('membre@exemple.fr');

    const response = await remove(member, { currentPassword: PASSWORD });

    expect(response.status).toBe(204);
    // The session cookie is removed from this browser.
    expect(response.headers['set-cookie'].some((cookie) => cookie.startsWith(`${SESSION_COOKIE}=;`))).toBe(true);
    expect(userRepository.users.map((user) => user.email)).toEqual(['autre@exemple.fr', 'admin@exemple.fr']);
    expect((await member.get('/api/auth/me')).status).toBe(401);
    expect((await otherDevice.get('/api/auth/me')).status).toBe(401);
    const login = await request(app)
      .post('/api/auth/login')
      .set('Origin', config.appOrigin)
      .send({ email: 'membre@exemple.fr', password: PASSWORD });
    expect(login.status).toBe(401);
  });

  it('refuses a wrong password, or none, and keeps the account', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const wrong = await remove(member, { currentPassword: 'Mauvais-2026!' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.code).toBe('INVALID_CURRENT_PASSWORD');

    const missing = await remove(member, {});
    expect(missing.status).toBe(400);
    expect(missing.body.errors[0].field).toBe('currentPassword');

    expect(userRepository.users).toHaveLength(3);
    expect((await member.get('/api/auth/me')).status).toBe(200);
  });

  it('limits repeated failures: 429 after 10 failures in 15 minutes', async () => {
    const member = await loggedIn('membre@exemple.fr');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await remove(member, { currentPassword: 'Mauvais-2026!' });
    }

    expect((await remove(member, { currentPassword: PASSWORD })).status).toBe(429);
    expect(userRepository.users).toHaveLength(3);
  });

  it('is for members only, and refuses a deletion sent from another site', async () => {
    const body = { currentPassword: PASSWORD };

    expect((await remove(request(app), body)).status).toBe(401);
    expect((await remove(await loggedIn('admin@exemple.fr'), body)).status).toBe(403);
    const member = await loggedIn('membre@exemple.fr');
    expect((await member.delete('/api/me').set('Origin', 'https://autre-site.example').send(body)).status).toBe(403);
    expect(userRepository.users).toHaveLength(3);
  });
});
