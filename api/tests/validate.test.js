import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createErrorHandler } from '../src/middlewares/errorHandler.js';
import { validate } from '../src/middlewares/validate.js';

/** Small application with one validated route, which echoes the validated values. */
function buildApp() {
  const app = express();
  app.use(express.json());
  app.post(
    '/items/:id',
    validate({
      params: z.object({ id: z.coerce.number().int().positive() }),
      query: z.strictObject({ page: z.coerce.number().int().min(1).default(1) }),
      body: z.strictObject({ email: z.email(), quantity: z.number().int().min(1) }),
    }),
    (req, res) => res.json(req.validated),
  );
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('validate', () => {
  it('passes the validated and converted values to the controller', async () => {
    const response = await request(buildApp())
      .post('/items/12?page=2')
      .send({ email: 'member@example.test', quantity: 3 });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      params: { id: 12 },
      query: { page: 2 },
      body: { email: 'member@example.test', quantity: 3 },
    });
  });

  it('applies the default values of the schemas', async () => {
    const response = await request(buildApp()).post('/items/12').send({ email: 'member@example.test', quantity: 1 });

    expect(response.body.query).toEqual({ page: 1 });
  });

  it('reports every invalid field of every part at once', async () => {
    const response = await request(buildApp()).post('/items/abc?page=0').send({ email: 'not-an-email', quantity: 0 });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.errors.map((error) => error.field)).toEqual(['id', 'page', 'email', 'quantity']);
  });

  it('refuses unknown query parameters and body fields', async () => {
    const response = await request(buildApp())
      .post('/items/12?page=1&sort=name')
      .send({ email: 'member@example.test', quantity: 1, role: 'admin' });

    expect(response.status).toBe(400);
    expect(response.body.errors).toEqual([
      { field: 'sort', message: 'Unknown field.' },
      { field: 'role', message: 'Unknown field.' },
    ]);
  });

  it('refuses a missing body', async () => {
    const response = await request(buildApp()).post('/items/12');

    expect(response.status).toBe(400);
    expect(response.body.errors.map((error) => error.field)).toEqual(['email', 'quantity']);
  });
});
