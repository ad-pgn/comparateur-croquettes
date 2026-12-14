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

const change = (agent, body) => agent.put('/api/me/email').set('Origin', config.appOrigin).send(body);

describe('PUT /api/me/email (US-23, RG-21)', () => {
  it('changes the address with the current password, keeps the session, and the new address logs in', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await change(member, { email: '  Camille.Nouvelle@Exemple.fr ', currentPassword: PASSWORD });

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ id: 1, email: 'camille.nouvelle@exemple.fr', role: 'member' });
    expect((await member.get('/api/auth/me')).body.data.email).toBe('camille.nouvelle@exemple.fr');
    const login = await request(app)
      .post('/api/auth/login')
      .set('Origin', config.appOrigin)
      .send({ email: 'camille.nouvelle@exemple.fr', password: PASSWORD });
    expect(login.status).toBe(200);
  });

  it('refuses a wrong current password with an explicit error, and changes nothing', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await change(member, { email: 'camille@exemple.fr', currentPassword: 'Mauvais-2026!' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_CURRENT_PASSWORD');
    expect(response.body.errors).toEqual([{ field: 'currentPassword', message: 'The current password is incorrect.' }]);
    expect(userRepository.users[0].email).toBe('membre@exemple.fr');
  });

  it('refuses an invalid address, the current one, and the address of another account', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const invalid = await change(member, { email: 'pas-une-adresse', currentPassword: PASSWORD });
    expect(invalid.status).toBe(400);
    expect(invalid.body.errors[0].field).toBe('email');

    const same = await change(member, { email: 'MEMBRE@exemple.fr', currentPassword: PASSWORD });
    expect(same.status).toBe(400);
    expect(same.body.errors).toEqual([{ field: 'email', message: 'Must be different from the current address.' }]);

    const used = await change(member, { email: 'autre@exemple.fr', currentPassword: PASSWORD });
    expect(used.status).toBe(409);
    expect(used.body.code).toBe('EMAIL_ALREADY_USED');
  });

  it('checks the password before the address: a wrong password does not reveal that an address is used', async () => {
    const member = await loggedIn('membre@exemple.fr');

    const response = await change(member, { email: 'autre@exemple.fr', currentPassword: 'Mauvais-2026!' });

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_CURRENT_PASSWORD');
  });

  it('limits repeated failures: 429 after 10 failures in 15 minutes', async () => {
    const member = await loggedIn('membre@exemple.fr');
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await change(member, { email: 'camille@exemple.fr', currentPassword: 'Mauvais-2026!' });
    }

    const response = await change(member, { email: 'camille@exemple.fr', currentPassword: PASSWORD });

    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBeDefined();
    expect(userRepository.users[0].email).toBe('membre@exemple.fr');
  });

  it('is for members only, and refuses a change sent from another site', async () => {
    const body = { email: 'camille@exemple.fr', currentPassword: PASSWORD };

    expect((await change(request(app), body)).status).toBe(401);
    expect((await change(await loggedIn('admin@exemple.fr'), body)).status).toBe(403);
    const member = await loggedIn('membre@exemple.fr');
    expect((await member.put('/api/me/email').set('Origin', 'https://autre-site.example').send(body)).status).toBe(403);
  });
});
