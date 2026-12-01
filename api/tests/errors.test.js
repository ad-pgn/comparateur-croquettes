import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { ConflictError, ValidationError } from '../src/errors/AppError.js';
import { createErrorHandler } from '../src/middlewares/errorHandler.js';

/** Minimal Express response double that records what is sent. */
function fakeResponse() {
  const res = {};
  res.status = vi.fn(() => res);
  res.type = vi.fn(() => res);
  res.json = vi.fn(() => res);
  return res;
}

const req = { method: 'POST', originalUrl: '/api/test' };
const handler = createErrorHandler({ logger: { error: vi.fn() } });

describe('createErrorHandler', () => {
  it('lists the invalid fields of a ZodError', () => {
    const schema = z.object({ email: z.email(), password: z.string().min(12) });
    const { error } = schema.safeParse({ email: 'not-an-email', password: 'short' });
    const res = fakeResponse();

    handler(error, req, res, () => {});

    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.type).toHaveBeenCalledWith('application/problem+json');
    const body = res.json.mock.calls[0][0];
    expect(body.code).toBe('VALIDATION_ERROR');
    expect(body.errors.map((item) => item.field)).toEqual(['email', 'password']);
  });

  it('keeps the specific code of an application error', () => {
    const res = fakeResponse();

    handler(new ConflictError('The product was modified by someone else.', 'VERSION_CONFLICT'), req, res, () => {});

    expect(res.status).toHaveBeenCalledWith(409);
    expect(res.json.mock.calls[0][0]).toMatchObject({ code: 'VERSION_CONFLICT', title: 'Conflict' });
  });

  it('omits the errors field when there is no invalid field', () => {
    const res = fakeResponse();

    handler(new ValidationError('Unknown query parameter.'), req, res, () => {});

    expect(res.json.mock.calls[0][0]).not.toHaveProperty('errors');
  });
});
