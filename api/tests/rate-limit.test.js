import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { createErrorHandler } from '../src/middlewares/errorHandler.js';
import { createRateLimiter, createRateLimits } from '../src/middlewares/rateLimit.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { validEnv } from './helpers/env.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

/** Small application with one limited route, answering 200 or, with ?fail, 401. */
function buildApp(options) {
  const app = express();
  app.use(express.json());
  app.post('/attempt', createRateLimiter(options), (req, res) => res.status(req.query.fail ? 401 : 200).end());
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('createRateLimiter', () => {
  it('answers 429 TOO_MANY_REQUESTS with Retry-After beyond the limit', async () => {
    const app = buildApp({ windowMs: 60_000, limit: 2 });

    const statuses = [];
    for (let attempt = 0; attempt < 3; attempt += 1) {
      statuses.push((await request(app).post('/attempt')).status);
    }
    const blocked = await request(app).post('/attempt');

    expect(statuses).toEqual([200, 200, 429]);
    expect(blocked.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(blocked.body).toMatchObject({ status: 429, code: 'TOO_MANY_REQUESTS' });
    expect(Number(blocked.headers['retry-after'])).toBeGreaterThan(0);
    expect(Number(blocked.headers['retry-after'])).toBeLessThanOrEqual(60);
  });

  it('starts again after the time window', async () => {
    const app = buildApp({ windowMs: 100, limit: 1 });
    await request(app).post('/attempt');
    expect((await request(app).post('/attempt')).status).toBe(429);

    await new Promise((resolve) => setTimeout(resolve, 150));

    expect((await request(app).post('/attempt')).status).toBe(200);
  });

  it('can count failed requests only', async () => {
    const app = buildApp({ windowMs: 60_000, limit: 1, skipSuccessfulRequests: true });

    expect((await request(app).post('/attempt')).status).toBe(200);
    expect((await request(app).post('/attempt')).status).toBe(200);
    expect((await request(app).post('/attempt?fail=1')).status).toBe(401);
    expect((await request(app).post('/attempt')).status).toBe(429);
  });

  it('can count by address typed, whatever its case', async () => {
    const app = buildApp({ windowMs: 60_000, limit: 1, key: (req) => req.body.email.toLowerCase() });

    await request(app).post('/attempt').send({ email: 'membre@exemple.fr' });

    expect((await request(app).post('/attempt').send({ email: 'MEMBRE@exemple.fr' })).status).toBe(429);
    expect((await request(app).post('/attempt').send({ email: 'autre@exemple.fr' })).status).toBe(200);
  });
});

describe('Limit of registrations', () => {
  it('refuses the 11th registration within an hour from the same address', async () => {
    const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
    const authService = new AuthService({
      userRepository: new FakeUserRepository(),
      passwordService: new PasswordService(),
    });
    const app = createApp({ config, authService, rateLimits: createRateLimits(), logger: { error: vi.fn() } });

    const statuses = [];
    for (let attempt = 0; attempt < 11; attempt += 1) {
      // Invalid requests: they are counted too, and no password is hashed.
      const response = await request(app).post('/api/auth/register').set('Origin', config.appOrigin).send({});
      statuses.push(response.status);
    }

    expect(statuses.slice(0, 10).every((status) => status === 400)).toBe(true);
    expect(statuses[10]).toBe(429);
  });
});
