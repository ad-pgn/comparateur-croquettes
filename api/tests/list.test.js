import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { createErrorHandler } from '../src/middlewares/errorHandler.js';
import { validate } from '../src/middlewares/validate.js';
import { pageMeta, toFindOptions } from '../src/repositories/pagination.js';
import { listQuerySchema } from '../src/validation/list.js';

const schema = listQuerySchema({
  sortFields: ['name', 'createdAt'],
  filters: { q: z.string().trim().min(2, 'Must contain at least 2 characters.').optional() },
});

/** Small application with one list route, which echoes the validated query. */
function buildApp() {
  const app = express();
  app.get('/items', validate({ query: schema }), (req, res) => res.json(req.validated.query));
  app.use(createErrorHandler({ logger: { error: vi.fn() } }));
  return app;
}

describe('listQuerySchema', () => {
  it('gives page 1 of 20 items sorted by name when the request gives nothing', async () => {
    const response = await request(buildApp()).get('/items');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ page: 1, pageSize: 20, sort: 'name' });
  });

  it('converts the values of the query string and keeps the filters of the list', async () => {
    const response = await request(buildApp()).get('/items?page=3&pageSize=50&sort=-createdAt&q=adult');

    expect(response.body).toEqual({ page: 3, pageSize: 50, sort: '-createdAt', q: 'adult' });
  });

  it.each([
    ['page=0', 'page', 'Must be at least 1.'],
    ['page=1.5', 'page', 'Must be a whole number.'],
    ['page=abc', 'page', 'Must be a whole number.'],
    ['page=1&page=2', 'page', 'Must be a whole number.'],
    ['pageSize=0', 'pageSize', 'Must be at least 1.'],
    ['pageSize=51', 'pageSize', 'Must be at most 50.'],
    ['sort=price', 'sort', 'Must be one of: name, -name, createdAt, -createdAt.'],
    ['sort=--name', 'sort', 'Must be one of: name, -name, createdAt, -createdAt.'],
    ['q=a', 'q', 'Must contain at least 2 characters.'],
    ['limit=10', 'limit', 'Unknown field.'],
  ])('refuses ?%s with 400 and the field concerned', async (queryString, field, message) => {
    const response = await request(buildApp()).get(`/items?${queryString}`);

    expect(response.status).toBe(400);
    expect(response.body.code).toBe('VALIDATION_ERROR');
    expect(response.body.errors).toEqual([{ field, message }]);
  });

  it('refuses a default sort that is not one of the sort fields', () => {
    expect(() => listQuerySchema({ sortFields: ['name'], defaultSort: 'price' })).toThrow(/default sort/);
  });
});

describe('toFindOptions', () => {
  const columns = { name: 'name', createdAt: 'createdAt' };

  it('turns the page into limit and offset', () => {
    expect(toFindOptions({ page: 1, pageSize: 20, sort: 'name' }, columns)).toMatchObject({ limit: 20, offset: 0 });
    expect(toFindOptions({ page: 3, pageSize: 10, sort: 'name' }, columns)).toMatchObject({ limit: 10, offset: 20 });
  });

  it('sorts by the declared column, then by the primary key so that the order is stable between pages', () => {
    expect(toFindOptions({ page: 1, pageSize: 20, sort: 'name' }, columns).order).toEqual([
      ['name', 'ASC'],
      ['id', 'ASC'],
    ]);
    expect(toFindOptions({ page: 1, pageSize: 20, sort: '-createdAt' }, columns, 'productId').order).toEqual([
      ['createdAt', 'DESC'],
      ['productId', 'ASC'],
    ]);
  });

  it('does not add the primary key twice when the list is sorted by it', () => {
    expect(toFindOptions({ page: 1, pageSize: 20, sort: '-id' }, { id: 'id' }).order).toEqual([['id', 'DESC']]);
  });

  it('refuses a sort field without a declared column', () => {
    expect(() => toFindOptions({ page: 1, pageSize: 20, sort: 'toString' }, columns)).toThrow(/Unknown sort field/);
  });
});

describe('pageMeta', () => {
  it('counts the pages, the last one being incomplete', () => {
    expect(pageMeta({ page: 1, pageSize: 20 }, 43)).toEqual({ page: 1, pageSize: 20, totalItems: 43, totalPages: 3 });
    expect(pageMeta({ page: 2, pageSize: 20 }, 40)).toEqual({ page: 2, pageSize: 20, totalItems: 40, totalPages: 2 });
  });

  it('gives 0 pages for an empty list', () => {
    expect(pageMeta({ page: 1, pageSize: 20 }, 0)).toEqual({ page: 1, pageSize: 20, totalItems: 0, totalPages: 0 });
  });
});
