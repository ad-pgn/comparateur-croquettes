import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/index.js';
import { AuthService } from '../src/services/AuthService.js';
import { PasswordService } from '../src/services/PasswordService.js';
import { ReferenceService } from '../src/services/ReferenceService.js';
import { REFERENCE_SCHEMAS } from '../src/validation/references.js';
import { validEnv } from './helpers/env.js';
import { FakeReferenceRepository } from './helpers/FakeReferenceRepository.js';
import { FakeUserRepository } from './helpers/FakeUserRepository.js';

const config = loadConfig({ ...validEnv, NODE_ENV: 'test' });
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };

let app;
let repository;

beforeEach(async () => {
  const authService = new AuthService({
    userRepository: new FakeUserRepository(),
    passwordService: new PasswordService(),
  });
  await authService.createAdministrator({ email: 'admin@exemple.fr', password: PASSWORD });
  await authService.register({ email: 'membre@exemple.fr', password: PASSWORD, privacyAccepted: true });
  repository = new FakeReferenceRepository({
    ingredients: [
      { id: 1, name: 'Poulet déshydraté', productCount: 3 },
      { id: 2, name: 'Riz', productCount: 0 },
    ],
    constituents: [
      { id: 1, code: 'protein', name: 'Protéines brutes', unit: '%', isMandatory: true, displayOrder: 1 },
      { id: 9, code: 'omega_3', name: 'Acides gras oméga-3', unit: '%', isMandatory: false, displayOrder: 8 },
    ],
  });
  app = createApp({
    config,
    authService,
    referenceService: new ReferenceService({ referenceRepository: repository }),
    logger: { error: vi.fn() },
  });
});

/** Agent logged in with the given account. */
async function loggedIn(email = 'admin@exemple.fr') {
  const agent = request.agent(app);
  await agent.post('/api/auth/login').set(ORIGIN).send({ email, password: PASSWORD });
  return agent;
}

describe('Reference schemas', () => {
  it('trims the names and refuses an empty one', () => {
    expect(REFERENCE_SCHEMAS.ingredients.createSchema.parse({ name: '  Riz  ' })).toEqual({ name: 'Riz' });
    expect(REFERENCE_SCHEMAS.ingredients.createSchema.safeParse({ name: '   ' }).success).toBe(false);
  });

  it('stores an empty optional field of an additive as null, and checks its category', () => {
    const schema = REFERENCE_SCHEMAS.additives.createSchema;
    expect(schema.parse({ name: 'Vitamine E', euCode: '', category: 'nutritional' })).toEqual({
      name: 'Vitamine E',
      euCode: null,
      category: 'nutritional',
    });
    expect(schema.safeParse({ name: 'Vitamine E', category: 'colourant' }).success).toBe(false);
  });

  it('checks the code of a constituent, which cannot be changed afterwards', () => {
    const { createSchema, updateSchema } = REFERENCE_SCHEMAS.constituents;
    const valid = { code: 'omega_3', name: 'Oméga-3', unit: '%', displayOrder: 8 };
    expect(createSchema.parse(valid)).toEqual({ ...valid, isMandatory: false });
    expect(createSchema.safeParse({ ...valid, code: 'Omega 3' }).success).toBe(false);
    expect(updateSchema.safeParse({ code: 'other' }).success).toBe(false);
  });

  it('refuses an empty update', () => {
    expect(REFERENCE_SCHEMAS.additives.updateSchema.safeParse({}).success).toBe(false);
  });
});

describe('/api/admin/{reference} (US-18)', () => {
  it('lists a reference with the number of products using each item', async () => {
    const agent = await loggedIn();

    const response = await agent.get('/api/admin/ingredients');

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([
      { id: 1, name: 'Poulet déshydraté', productCount: 3 },
      { id: 2, name: 'Riz', productCount: 0 },
    ]);
    expect(response.body.meta).toEqual({ page: 1, pageSize: 20, totalItems: 2, totalPages: 1 });
  });

  it('creates an item: 201, its address and its content', async () => {
    const agent = await loggedIn();

    const response = await agent.post('/api/admin/specific-needs').set(ORIGIN).send({ name: ' Peau sensible ' });

    expect(response.status).toBe(201);
    expect(response.headers.location).toBe(`/api/admin/specific-needs/${response.body.data.id}`);
    expect(response.body.data).toMatchObject({ name: 'Peau sensible', productCount: 0 });
  });

  it('refuses an item that already exists with 409 and the field concerned', async () => {
    const agent = await loggedIn();

    const response = await agent.post('/api/admin/ingredients').set(ORIGIN).send({ name: 'Riz' });

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('ALREADY_EXISTS');
    expect(response.body.errors).toEqual([{ field: 'name', message: 'Already used.' }]);
  });

  it('refuses an unknown field, an invalid identifier or an empty update with 400', async () => {
    const agent = await loggedIn();

    const unknown = await agent.post('/api/admin/ingredients').set(ORIGIN).send({ name: 'Maïs', id: 7 });
    const badId = await agent.patch('/api/admin/ingredients/abc').set(ORIGIN).send({ name: 'Maïs' });
    const empty = await agent.patch('/api/admin/ingredients/2').set(ORIGIN).send({});

    expect(unknown.body.errors).toEqual([{ field: 'id', message: 'Unknown field.' }]);
    expect(badId.body.errors).toEqual([{ field: 'id', message: 'Must be a whole number.' }]);
    expect(empty.status).toBe(400);
  });

  it('updates an item, and answers 404 for an item that does not exist', async () => {
    const agent = await loggedIn();

    const updated = await agent.patch('/api/admin/ingredients/2').set(ORIGIN).send({ name: 'Riz complet' });
    const missing = await agent.patch('/api/admin/ingredients/999').set(ORIGIN).send({ name: 'Orge' });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({ id: 2, name: 'Riz complet' });
    expect(missing.status).toBe(404);
  });

  it('deletes an unused item, and refuses an item used by products with 409', async () => {
    const agent = await loggedIn();

    const unused = await agent.delete('/api/admin/ingredients/2').set(ORIGIN);
    const used = await agent.delete('/api/admin/ingredients/1').set(ORIGIN);

    expect(unused.status).toBe(204);
    expect(used.status).toBe(409);
    expect(used.body).toMatchObject({
      code: 'REFERENCE_IN_USE',
      detail: 'This item is used by 3 products and cannot be deleted.',
    });
  });

  it('protects the constituents used by the application rules', async () => {
    const agent = await loggedIn();

    const deleted = await agent.delete('/api/admin/constituents/1').set(ORIGIN);
    const flag = await agent.patch('/api/admin/constituents/1').set(ORIGIN).send({ isMandatory: false });
    const renamed = await agent.patch('/api/admin/constituents/1').set(ORIGIN).send({ name: 'Protéines' });
    const other = await agent.delete('/api/admin/constituents/9').set(ORIGIN);

    expect(deleted.status).toBe(409);
    expect(deleted.body.code).toBe('REFERENCE_PROTECTED');
    expect(flag.status).toBe(409);
    expect(flag.body.errors).toEqual([{ field: 'isMandatory', message: 'Cannot be changed for this constituent.' }]);
    expect(renamed.status).toBe(200);
    expect(other.status).toBe(204);
  });

  it('answers 404 for an unknown reference, and 403 for a member', async () => {
    const admin = await loggedIn();
    const member = await loggedIn('membre@exemple.fr');

    expect((await admin.get('/api/admin/colours')).status).toBe(404);
    expect((await member.get('/api/admin/ingredients')).status).toBe(403);
    expect((await member.delete('/api/admin/ingredients/2').set(ORIGIN)).status).toBe(403);
  });
});
