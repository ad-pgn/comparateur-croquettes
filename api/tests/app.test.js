import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { HealthService } from '../src/services/HealthService.js';
import { validEnv } from './helpers/env.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test', BODY_LIMIT: '1kb' });
const APP_ORIGIN = config.appOrigin;
const silentLogger = { error: vi.fn() };

/** Builds the application with test doubles. */
function buildApp(overrides = {}) {
  return createApp({ config, logger: silentLogger, ...overrides });
}

describe('GET /api/health', () => {
  it('answers 200 with status ok when every check passes', async () => {
    const healthService = new HealthService({ checks: { mysql: async () => {} } });

    const response = await request(buildApp({ healthService })).get('/api/health');

    expect(response.status).toBe(200);
    expect(response.headers['content-type']).toMatch(/application\/json/);
    expect(response.body).toEqual({ data: { status: 'ok', checks: { mysql: 'up' } } });
  });

  it('answers 503 and names the component that is down', async () => {
    const healthService = new HealthService({
      checks: {
        mysql: async () => {},
        mongodb: async () => {
          throw new Error('connection refused');
        },
      },
    });

    const response = await request(buildApp({ healthService })).get('/api/health');

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      data: { status: 'error', checks: { mysql: 'up', mongodb: 'down' } },
    });
  });

  it('sends security headers and hides the framework', async () => {
    const response = await request(buildApp()).get('/api/health');

    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['content-security-policy']).toBeDefined();
    expect(response.headers['x-powered-by']).toBeUndefined();
  });
});

describe('Error handling', () => {
  it('answers 404 in the Problem Details format for an unknown route', async () => {
    const response = await request(buildApp()).get('/api/unknown');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Not found',
      status: 404,
      code: 'NOT_FOUND',
      detail: 'No route matches GET /api/unknown.',
    });
  });

  it('answers 400 INVALID_JSON for a malformed JSON body', async () => {
    const response = await request(buildApp())
      .post('/api/unknown')
      .set('Origin', APP_ORIGIN)
      .set('Content-Type', 'application/json')
      .send('{"email": ');

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('INVALID_JSON');
  });

  it('answers 413 PAYLOAD_TOO_LARGE above the body size limit', async () => {
    const response = await request(buildApp())
      .post('/api/unknown')
      .set('Origin', APP_ORIGIN)
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ text: 'x'.repeat(2048) }));

    expect(response.status).toBe(413);
    expect(response.body.code).toBe('PAYLOAD_TOO_LARGE');
  });

  it('answers a generic 500 without any internal detail for an unexpected error', async () => {
    const healthService = {
      check: async () => {
        throw new Error('SELECT * FROM user_account failed: secret detail');
      },
    };
    const logger = { error: vi.fn() };

    const response = await request(buildApp({ healthService, logger })).get('/api/health');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Internal server error',
      status: 500,
      code: 'INTERNAL_ERROR',
      detail: 'An unexpected error occurred.',
    });
    expect(JSON.stringify(response.body)).not.toContain('secret');
    expect(logger.error).toHaveBeenCalledOnce();
  });
});

describe('Origin check (CSRF)', () => {
  it.each([
    ['without Origin header', undefined],
    ['from another site', 'https://evil.example'],
    ['from another port of the same host', 'http://localhost:4000'],
  ])('refuses a state-changing request %s with 403 FORBIDDEN_ORIGIN', async (label, origin) => {
    const pending = request(buildApp()).post('/api/unknown').send({ email: 'member@example.test' });
    const response = await (origin ? pending.set('Origin', origin) : pending);

    expect(response.status).toBe(403);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body).toMatchObject({ status: 403, code: 'FORBIDDEN_ORIGIN' });
  });

  it.each(['PUT', 'PATCH', 'DELETE'])('also checks %s requests', async (method) => {
    const response = await request(buildApp())
      [method.toLowerCase()]('/api/unknown')
      .set('Origin', 'https://evil.example');

    expect(response.status).toBe(403);
  });

  it('lets a state-changing request from the application continue', async () => {
    const response = await request(buildApp()).post('/api/unknown').set('Origin', APP_ORIGIN).send({});

    // No route matches: the request went past the origin check.
    expect(response.status).toBe(404);
  });

  it('does not check read requests', async () => {
    const response = await request(buildApp()).get('/api/health').set('Origin', 'https://evil.example');

    expect(response.status).toBe(200);
  });
});
