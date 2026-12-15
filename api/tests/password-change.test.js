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
const NEW_PASSWORD = 'Gamelle-Pleine-2027!';

let app;

beforeEach(async () => {
  const authService = new AuthService({
    userRepository: new FakeUserRepository(),
    passwordService: new PasswordService(),
  });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  app = createApp({ config, authService, logger: { error: vi.fn() } });
});

async function loggedIn(email, password = PASSWORD) {
  const agent = request.agent(app);
  const response = await agent.post('/api/auth/login').set('Origin', config.appOrigin).send({ email, password });
  return { agent, status: response.status };
}

const change = (agent, body) => agent.put('/api/me/password').set('Origin', config.appOrigin).send(body);
/** Session id given by a `Set-Cookie` header. */
const sessionCookie = (response) =>
  (response.headers['set-cookie'] ?? []).find((cookie) => cookie.startsWith(`${SESSION_COOKIE}=`))?.split(';')[0];

describe('PUT /api/me/password (US-24, RG-21)', () => {
  it('changes the password: the new one logs in, the old one no longer', async () => {
    const { agent } = await loggedIn('membre@exemple.fr');

    const response = await change(agent, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(204);
    expect((await loggedIn('membre@exemple.fr', PASSWORD)).status).toBe(401);
    expect((await loggedIn('membre@exemple.fr', NEW_PASSWORD)).status).toBe(200);
  });

  it('gives the current session a new id, and closes every other session of the member', async () => {
    const { agent } = await loggedIn('membre@exemple.fr');
    const { agent: otherDevice } = await loggedIn('membre@exemple.fr');
    const before = sessionCookie(await agent.get('/api/auth/me'));

    const response = await change(agent, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    const after = sessionCookie(response);
    expect(after).toBeDefined();
    expect(after).not.toBe(before);
    expect((await agent.get('/api/auth/me')).status).toBe(200);
    expect((await otherDevice.get('/api/auth/me')).status).toBe(401);
  });

  it('refuses a wrong current password with an explicit error, and keeps the password', async () => {
    const { agent } = await loggedIn('membre@exemple.fr');

    const response = await change(agent, { currentPassword: 'Mauvais-2026!', newPassword: NEW_PASSWORD });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_CURRENT_PASSWORD');
    expect(response.body.errors[0].field).toBe('currentPassword');
    expect((await loggedIn('membre@exemple.fr', PASSWORD)).status).toBe(200);
  });

  it('refuses a new password that does not meet RG-15, or that is the current one', async () => {
    const { agent } = await loggedIn('membre@exemple.fr');

    const weak = await change(agent, { currentPassword: PASSWORD, newPassword: 'court' });
    expect(weak.status).toBe(400);
    expect(weak.body.errors[0].field).toBe('newPassword');

    const same = await change(agent, { currentPassword: PASSWORD, newPassword: PASSWORD });
    expect(same.status).toBe(400);
    expect(same.body.errors).toEqual([
      { field: 'newPassword', message: 'Must be different from the current password.' },
    ]);
  });

  it('limits repeated failures: 429 after 10 failures in 15 minutes', async () => {
    const { agent } = await loggedIn('membre@exemple.fr');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await change(agent, { currentPassword: 'Mauvais-2026!', newPassword: NEW_PASSWORD });
    }

    const response = await change(agent, { currentPassword: PASSWORD, newPassword: NEW_PASSWORD });

    expect(response.status).toBe(429);
    expect((await loggedIn('membre@exemple.fr', PASSWORD)).status).toBe(200);
  });

  it('is for members only, and refuses a change sent from another site', async () => {
    const body = { currentPassword: PASSWORD, newPassword: NEW_PASSWORD };

    expect((await change(request(app), body)).status).toBe(401);
    expect((await change((await loggedIn('admin@exemple.fr')).agent, body)).status).toBe(403);
    const { agent } = await loggedIn('membre@exemple.fr');
    expect((await agent.put('/api/me/password').set('Origin', 'https://autre-site.example').send(body)).status).toBe(
      403,
    );
  });
});
