import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';

let app;
let authService;

beforeEach(async () => {
  authService = new AuthService({ userRepository: new FakeUserRepository(), passwordService: new PasswordService() });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  app = createApp({ config, authService, logger: { error: vi.fn() } });
});

/** Agent logged in with the given account, as from the web application. */
async function loggedIn(email) {
  const agent = request.agent(app);
  const response = await agent
    .post('/api/auth/login')
    .set('Origin', config.appOrigin)
    .send({ email, password: PASSWORD });
  expect(response.status).toBe(200);
  return agent;
}

describe('Access to /api/admin (US-15)', () => {
  it('refuses a visitor without session with 401, even on an address that does not exist', async () => {
    for (const path of ['/api/admin/products', '/api/admin/adresse-inconnue']) {
      const response = await request(app).get(path);

      expect(response.status).toBe(401);
      expect(response.body.code).toBe('UNAUTHORIZED');
    }
  });

  it('refuses a member with 403, for reading and for writing', async () => {
    const agent = await loggedIn('membre@exemple.fr');

    const read = await agent.get('/api/admin/products');
    const write = await agent.post('/api/admin/products').set('Origin', config.appOrigin).send({});

    for (const response of [read, write]) {
      expect(response.status).toBe(403);
      expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
      expect(response.body).toEqual({
        type: 'about:blank',
        title: 'Forbidden',
        status: 403,
        code: 'FORBIDDEN',
        detail: 'You are not allowed to perform this action.',
      });
    }
  });

  it('lets an administrator through the check (then 404 for an unknown back-office address)', async () => {
    const agent = await loggedIn('admin@exemple.fr');

    const response = await agent.get('/api/admin/section-inconnue');

    expect(response.status).toBe(404);
    expect(response.body.code).toBe('NOT_FOUND');
  });

  it('refuses an administrator again once logged out', async () => {
    const agent = await loggedIn('admin@exemple.fr');
    await agent.post('/api/auth/logout').set('Origin', config.appOrigin);

    expect((await agent.get('/api/admin/products')).status).toBe(401);
  });

  it('never gives the admin role through the public registration (RG-15)', async () => {
    const response = await request(app)
      .post('/api/auth/register')
      .set('Origin', config.appOrigin)
      .send({ email: 'pirate@exemple.fr', password: PASSWORD, privacyAccepted: true, role: 'admin' });

    expect(response.status).toBe(400);
    await expect(authService.authenticate({ email: 'pirate@exemple.fr', password: PASSWORD })).rejects.toThrow();
  });
});
