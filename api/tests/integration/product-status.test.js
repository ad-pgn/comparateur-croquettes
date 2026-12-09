import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../src/app.js';
import { SessionStore } from '../../src/auth/SessionStore.js';
import { ProductRepository } from '../../src/repositories/ProductRepository.js';
import { UserRepository } from '../../src/repositories/UserRepository.js';
import { AuthService } from '../../src/services/AuthService.js';
import { PasswordService } from '../../src/services/PasswordService.js';
import { ProductService } from '../../src/services/ProductService.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { config, models } = databases;
const { Brand, ProductLine, Product, Ingredient, Constituent, Seller, PriceRecord, Packaging, Favorite, DataSource } =
  models;
const suffix = Date.now();
const adminEmail = `admin-status-${suffix}@exemple.test`;
const memberEmail = `membre-status-${suffix}@exemple.test`;
const PASSWORD = 'Croquettes-2026';
const ORIGIN = { Origin: config.appOrigin };
const prefix = `Zz Statut ${suffix}`;

const authService = new AuthService({
  userRepository: new UserRepository({ models }),
  passwordService: new PasswordService(),
});
const app = createApp({
  config,
  authService,
  productService: new ProductService({ productRepository: new ProductRepository({ models }) }),
  sessionStore: new SessionStore({ models, ttlMs: config.session.ttlMs }),
  logger: { error: vi.fn() },
});

let admin;
let line;
let ingredient;
let mandatory;

/** A product as the form sends it; `complete` adds everything RG-10 needs, except the price record. */
function productBody(overrides = {}, complete = false) {
  return {
    productLineId: line.id,
    speciesId: 1,
    foodTypeId: 1,
    name: `${prefix} Adulte`,
    packagings: [{ netWeightG: 12000 }],
    ...(complete
      ? {
          verificationStatus: 'verified',
          ingredients: [{ ingredientId: ingredient.id }],
          constituents: mandatory.map((constituent) => ({ constituentId: constituent.id, amount: 10 })),
          sources: [{ sourceType: 'label', consultedOn: '2026-10-17' }],
        }
      : {}),
    ...overrides,
  };
}

const setStatus = (id, status) => admin.patch(`/api/admin/products/${id}/status`).set(ORIGIN).send({ status });

beforeAll(async () => {
  await authService.createAdministrator({ email: adminEmail, password: PASSWORD });
  admin = request.agent(app);
  await admin.post('/api/auth/login').set(ORIGIN).send({ email: adminEmail, password: PASSWORD });
  const brand = await Brand.create({ name: `${prefix} Marque`, slug: `zz-statut-${suffix}` });
  line = await ProductLine.create({ name: 'Essentielle', slug: 'essentielle', brandId: brand.id });
  ingredient = await Ingredient.create({ name: `${prefix} Volaille` });
  mandatory = await Constituent.findAll({ where: { isMandatory: true }, order: [['displayOrder', 'ASC']] });
});

afterAll(async () => {
  const user = await models.UserAccount.findOne({ where: { email: memberEmail } });
  if (user) {
    await Favorite.destroy({ where: { userAccountId: user.id } });
    await user.destroy();
  }
  await Product.destroy({ where: { productLineId: line.id } });
  await line.destroy();
  await Brand.destroy({ where: { name: `${prefix} Marque` } });
  await ingredient.destroy();
  await models.UserAccount.destroy({ where: { email: adminEmail } });
  await databases.close();
});

describe('Status of a product with the MySQL database (US-21)', () => {
  let product;

  it('lists what prevents the publication of an incomplete draft (RG-10)', async () => {
    product = (await admin.post('/api/admin/products').set(ORIGIN).send(productBody())).body.data;

    expect(product.publication.ready).toBe(false);
    expect(product.publication.missing.map((item) => item.field)).toEqual([
      'ingredients',
      ...mandatory.map((constituent) => `constituents.${constituent.code}`),
      'sources',
      'verificationStatus',
      'priceRecords',
    ]);
  });

  it('refuses the publication with 422 and the missing items, without changing the status', async () => {
    const response = await setStatus(product.id, 'published');

    expect(response.status).toBe(422);
    expect(response.body.code).toBe('PUBLICATION_REQUIREMENTS_NOT_MET');
    expect(response.body.errors).toEqual(product.publication.missing);
    expect((await Product.findByPk(product.id)).status).toBe('draft');
  });

  it('publishes a complete product, and increases its version', async () => {
    const updated = (
      await admin
        .put(`/api/admin/products/${product.id}`)
        .set(ORIGIN)
        .send(
          productBody(
            { version: 0, slug: product.slug, packagings: [{ id: product.packagings[0].id, netWeightG: 12000 }] },
            true,
          ),
        )
    ).body.data;
    expect(updated.publication.missing.map((item) => item.field)).toEqual(['priceRecords']);
    const seller = await Seller.findOne();
    await PriceRecord.create({
      price: 59.9,
      priceType: 'retailer',
      recordedOn: '2026-10-17',
      url: 'https://www.exemple.fr/prix',
      packagingId: product.packagings[0].id,
      sellerId: seller.id,
    });

    const response = await setStatus(product.id, 'published');

    expect(response.status).toBe(200);
    expect(response.body.data).toMatchObject({
      status: 'published',
      version: 2,
      publication: { ready: true, missing: [] },
    });
    product = response.body.data;
  });

  it('cancels an update that would make a published product unpublishable', async () => {
    const response = await admin
      .put(`/api/admin/products/${product.id}`)
      .set(ORIGIN)
      .send(
        productBody(
          {
            version: product.version,
            slug: product.slug,
            sources: [],
            packagings: [{ id: product.packagings[0].id, netWeightG: 12000 }],
          },
          true,
        ),
      );

    expect(response.status).toBe(422);
    expect(response.body.errors).toEqual([{ field: 'sources', message: 'At least one source is required.' }]);
    // Rolled back: the source is still there, and the version did not change.
    expect(await DataSource.count({ where: { productId: product.id } })).toBe(1);
    expect((await Product.findByPk(product.id)).version).toBe(product.version);
  });

  it('refuses a form opened before the status changed (RG-18)', async () => {
    const response = await admin
      .put(`/api/admin/products/${product.id}`)
      .set(ORIGIN)
      .send(productBody({ version: 1, slug: product.slug }, true));

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('VERSION_CONFLICT');
  });

  it('refuses to delete a published product, then archives it', async () => {
    const deletion = await admin.delete(`/api/admin/products/${product.id}`).set(ORIGIN);
    const archived = await setStatus(product.id, 'archived');

    expect(deletion.status).toBe(409);
    expect(deletion.body.code).toBe('PRODUCT_PUBLISHED');
    expect(archived.body.data.status).toBe('archived');
  });

  it('refuses to delete a product kept in the favourites of a member: it can only be archived', async () => {
    const member = await models.UserAccount.create({
      email: memberEmail,
      passwordHash: 'not-a-real-hash',
      role: 'member',
      privacyAcceptedAt: new Date(),
    });
    await Favorite.create({ userAccountId: member.id, productId: product.id });

    const response = await admin.delete(`/api/admin/products/${product.id}`).set(ORIGIN);

    expect(response.status).toBe(409);
    expect(response.body.code).toBe('PRODUCT_IN_USE');
    expect(await Product.findByPk(product.id)).not.toBeNull();
  });

  it('deletes a draft with everything that belongs to it', async () => {
    const draft = (
      await admin
        .post('/api/admin/products')
        .set(ORIGIN)
        .send(productBody({ name: `${prefix} Brouillon` }, true))
    ).body.data;

    const response = await admin.delete(`/api/admin/products/${draft.id}`).set(ORIGIN);

    expect(response.status).toBe(204);
    expect(await Product.findByPk(draft.id)).toBeNull();
    expect(await Packaging.count({ where: { productId: draft.id } })).toBe(0);
    expect(await DataSource.count({ where: { productId: draft.id } })).toBe(0);
  });

  it('answers 404 for a product that does not exist, and does nothing when the status is the same', async () => {
    expect((await setStatus(999999, 'archived')).status).toBe(404);
    expect((await admin.delete('/api/admin/products/999999').set(ORIGIN)).status).toBe(404);
    const same = await setStatus(product.id, 'archived');
    expect(same.body.data.version).toBe(product.version + 1);
  });
});
