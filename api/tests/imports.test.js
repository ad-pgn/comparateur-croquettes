import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { equivalentGtins } from '../../shared/gtin.js';
import { OPFF_USER_AGENT, OpenPetFoodFactsClient } from '../src/clients/OpenPetFoodFactsClient.js';
import { mapImport } from '../src/mappers/openPetFoodFacts.js';
import { ImportService } from '../src/services/ImportService.js';
import { importCreateSchema, productCreateRequestSchema } from '../src/validation/imports.js';

/** Raw response recorded from Open Pet Food Facts (tests/fixtures/opff): the API is never called. */
function fixture(name) {
  return JSON.parse(readFileSync(new URL(`./fixtures/opff/${name}.json`, import.meta.url), 'utf8'));
}

const ULTIMA = { file: 'petfood-ultima-3700260215691', barcode: '3700260215691' };
const REAL_NATURE = { file: 'petfood-real-nature-4047777108689', barcode: '4047777108689' };
const ROYAL_CANIN = { file: 'petfood-royal-canin-3182550846127', barcode: '3182550846127' };
const IMPORT_ID = '6759a1b2c3d4e5f6a7b8c9d0';
const FETCHED_AT = new Date('2026-12-10T14:05:00Z');

const choices = {
  brands: [
    { id: 7, name: 'Ultima' },
    { id: 8, name: 'Real Nature' },
    { id: 9, name: 'Royal Canin' },
  ],
  species: [{ id: 1, name: 'Chien' }],
  foodTypes: [{ id: 1, name: 'Croquettes' }],
};

/** Stored import of a recorded response. */
function record({ file, barcode }, overrides = {}) {
  return {
    id: IMPORT_ID,
    barcode,
    apiVersion: 'v3.5',
    requestUrl: `https://world.openpetfoodfacts.org/api/v3.5/product/${barcode}`,
    fetchedAt: FETCHED_AT,
    status: 'pending',
    productId: null,
    mappedAt: null,
    payload: fixture(file),
    ...overrides,
  };
}

/** `fetch` replaced by one recorded answer. */
function answering(status, body) {
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  return vi.fn(async () => new Response(status === 302 ? null : text, { status }));
}

describe('equivalentGtins', () => {
  it('gives the writings of a barcode with more or fewer leading zeros', () => {
    expect(equivalentGtins('052742282107')).toEqual(['052742282107', '0052742282107', '00052742282107']);
    expect(equivalentGtins('3182550846127')).toEqual(['3182550846127', '03182550846127']);
    expect(equivalentGtins('96385074')).toEqual(['96385074', '000096385074', '0000096385074', '00000096385074']);
  });
});

describe('Import schemas (US-20)', () => {
  it('checks the barcode before any call', () => {
    expect(importCreateSchema.parse({ barcode: ' 3182550846127 ' })).toEqual({ barcode: '3182550846127' });
    for (const barcode of ['3182550846128', '318255084612A', '123', '']) {
      expect(importCreateSchema.safeParse({ barcode }).success).toBe(false);
    }
  });

  it('accepts a product with the id of its import', () => {
    const product = { productLineId: 1, speciesId: 1, foodTypeId: 1, name: 'Mini Senior' };
    expect(productCreateRequestSchema.parse({ ...product, importId: IMPORT_ID }).importId).toBe(IMPORT_ID);
    expect(productCreateRequestSchema.parse(product).importId).toBeUndefined();
    expect(productCreateRequestSchema.safeParse({ ...product, importId: 'not-an-id' }).error.issues[0]).toMatchObject({
      path: ['importId'],
      message: 'Must be an import id.',
    });
  });
});

describe('OpenPetFoodFactsClient', () => {
  it('reads a pet food product with the pinned version, its User-Agent and no redirection', async () => {
    const fetch = answering(200, fixture(ULTIMA.file));
    const client = new OpenPetFoodFactsClient({ fetch });

    const response = await client.fetchProduct(ULTIMA.barcode);

    expect(response).toEqual({
      apiVersion: 'v3.5',
      requestUrl: 'https://world.openpetfoodfacts.org/api/v3.5/product/3700260215691',
      payload: fixture(ULTIMA.file),
    });
    const [url, options] = fetch.mock.calls[0];
    expect(url).toBe('https://world.openpetfoodfacts.org/api/v3.5/product/3700260215691');
    expect(options.headers['User-Agent']).toBe(OPFF_USER_AGENT);
    expect(OPFF_USER_AGENT).toMatch(/^comparateur-croquettes\/\d+\.\d+\.\d+ \(https:\/\/github\.com\//);
    expect(options.redirect).toBe('manual');
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it('tells an unknown barcode from a product that is not pet food', async () => {
    const unknown = new OpenPetFoodFactsClient({ fetch: answering(404, fixture('not-found-3999999999990')) });
    await expect(unknown.fetchProduct('3999999999990')).rejects.toMatchObject({
      status: 404,
      code: 'UNKNOWN_BARCODE',
    });

    const otherType = new OpenPetFoodFactsClient({
      fetch: answering(404, fixture('other-product-type-3017620422003')),
    });
    await expect(otherType.fetchProduct('3017620422003')).rejects.toMatchObject({ status: 422, code: 'NOT_PET_FOOD' });

    // Defensive check: a product of another type answered with 200 is refused too.
    const food = new OpenPetFoodFactsClient({ fetch: answering(200, fixture('food-2000000000008')) });
    await expect(food.fetchProduct('2000000000008')).rejects.toMatchObject({ status: 422, code: 'NOT_PET_FOOD' });
  });

  it('answers "try again later" when Open Pet Food Facts limits the requests', async () => {
    for (const status of [429, 503]) {
      const client = new OpenPetFoodFactsClient({ fetch: answering(status, '') });
      await expect(client.fetchProduct(ULTIMA.barcode)).rejects.toMatchObject({
        status: 503,
        code: 'OPFF_RATE_LIMITED',
      });
    }
  });

  it('answers "unavailable" for a server error, a redirection, a body that is not JSON or a network error', async () => {
    const fetches = [
      answering(500, 'Internal Server Error'),
      answering(302, ''),
      answering(200, '<html>maintenance</html>'),
      answering(200, { status: 'failure', result: { id: 'unexpected' } }),
      vi.fn(async () => {
        throw new TypeError('fetch failed');
      }),
    ];
    for (const fetch of fetches) {
      const client = new OpenPetFoodFactsClient({ fetch });
      await expect(client.fetchProduct(ULTIMA.barcode)).rejects.toMatchObject({
        status: 502,
        code: 'OPFF_UNAVAILABLE',
      });
    }
  });

  it('gives up a call that takes too long (504)', async () => {
    // Never answers: only the abort signal ends the call.
    const fetch = vi.fn(
      (url, { signal }) =>
        new Promise((resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    const client = new OpenPetFoodFactsClient({ fetch, timeoutMs: 20 });

    await expect(client.fetchProduct(ULTIMA.barcode)).rejects.toMatchObject({ status: 504, code: 'OPFF_TIMEOUT' });
  });

  it('sends at most 10 requests per minute, below the limit of Open Pet Food Facts', async () => {
    let now = 0;
    const fetch = vi.fn(async () => new Response(JSON.stringify(fixture(ULTIMA.file)), { status: 200 }));
    const client = new OpenPetFoodFactsClient({ fetch, now: () => now });

    for (let call = 0; call < 10; call += 1) {
      await client.fetchProduct(ULTIMA.barcode);
    }
    await expect(client.fetchProduct(ULTIMA.barcode)).rejects.toMatchObject({ status: 503, code: 'OPFF_RATE_LIMITED' });
    expect(fetch).toHaveBeenCalledTimes(10);

    now = 60 * 1000;
    await expect(client.fetchProduct(ULTIMA.barcode)).resolves.toMatchObject({ apiVersion: 'v3.5' });
  });
});

describe('mapImport', () => {
  it('proposes the identification data and the composition of a dry dog food', () => {
    const { proposal, opff } = mapImport(record(ULTIMA), choices);

    expect(proposal).toEqual({
      // `última` gives the same slug as the brand Ultima of the catalogue.
      brandId: 7,
      productLineId: null,
      speciesId: 1,
      foodTypeId: 1,
      name: 'Aliment pour chien Ultima Spécial Mini Senior (1-10kg)',
      labelComposition: expect.stringMatching(/^RÉ LES ALIMENT COMPLET \(10%\), blé complet \(8%\)/),
      verificationStatus: 'unverified',
      // No quantity in Open Pet Food Facts: the weight is left empty, never guessed.
      packagings: [{ netWeightG: null, ean: '3700260215691' }],
      sources: [
        {
          sourceType: 'open_pet_food_facts',
          url: 'https://world.openpetfoodfacts.org/product/3700260215691',
          consultedOn: '2026-12-10',
          externalId: '3700260215691',
        },
      ],
    });
    expect(opff).toEqual({
      url: 'https://world.openpetfoodfacts.org/product/3700260215691',
      brands: 'última',
      quantity: '',
      categories: ['en:dog-and-cat-food', 'en:dog-food', 'en:dry-pet-food', 'en:dry-dog-food', 'en:pet-food'],
      countries: ['en:france'],
      completeness: 57.5,
      ingredientsCompleted: true,
      nutritionFactsCompleted: true,
      lastModifiedOn: '2026-09-09',
    });
  });

  it('converts the quantity to grams and proposes no food type without a category of dry food', () => {
    const { proposal, opff } = mapImport(record(REAL_NATURE), choices);

    expect(proposal).toMatchObject({
      brandId: 8,
      speciesId: 1,
      foodTypeId: null,
      name: 'True Country',
      labelComposition: expect.stringMatching(/^35% poulet \(à base de coeurs/),
      packagings: [{ netWeightG: 800, ean: '4047777108689' }],
    });
    expect(opff.completeness).toBe(78.8);
  });

  it('keeps empty what Open Pet Food Facts does not know', () => {
    const { proposal, opff } = mapImport(record(ROYAL_CANIN), { ...choices, brands: [] });

    expect(proposal).toMatchObject({
      brandId: null,
      name: 'Professional Facility Dog',
      labelComposition: null,
      packagings: [{ netWeightG: 17000, ean: '3182550846127' }],
    });
    expect(opff).toMatchObject({ completeness: 35, ingredientsCompleted: false, nutritionFactsCompleted: false });
  });

  it('never proposes analytical constituents or additives (typed from the official label)', () => {
    const { proposal } = mapImport(record(REAL_NATURE), choices);
    expect(proposal).not.toHaveProperty('constituents');
    expect(proposal).not.toHaveProperty('additives');
  });
});

/** Service with test doubles: Open Pet Food Facts, MongoDB and MySQL are never reached. */
function service({ stored = record(ULTIMA), usedBy = null, fetchProduct, markMapped } = {}) {
  const imports = {
    create: vi.fn(async (values) => ({
      id: IMPORT_ID,
      fetchedAt: FETCHED_AT,
      status: 'pending',
      productId: null,
      mappedAt: null,
      ...values,
    })),
    findById: vi.fn(async (id) => (stored && id === stored.id ? stored : null)),
    markMapped: markMapped ?? vi.fn(async () => true),
    markRejected: vi.fn(async () => stored?.status === 'pending'),
  };
  const client = {
    fetchProduct:
      fetchProduct ??
      vi.fn(async (barcode) => ({
        apiVersion: 'v3.5',
        requestUrl: `https://world.openpetfoodfacts.org/api/v3.5/product/${barcode}`,
        payload: fixture(ULTIMA.file),
      })),
  };
  const products = { findPackagingByBarcode: vi.fn(async () => usedBy) };
  const productService = {
    formOptions: vi.fn(async () => choices),
    create: vi.fn(async (values) => ({ id: 42, ...values })),
  };
  const logger = { error: vi.fn() };
  const importService = new ImportService({
    importRepository: imports,
    openPetFoodFactsClient: client,
    productRepository: products,
    productService,
    logger,
  });
  return { importService, imports, client, products, productService, logger };
}

const completed = {
  productLineId: 3,
  speciesId: 1,
  foodTypeId: 1,
  name: 'Spécial Mini Senior',
  verificationStatus: 'verified',
  packagings: [{ netWeightG: 3000, ean: '3700260215691' }],
  sources: [],
};

describe('ImportService (US-20)', () => {
  it('refuses a barcode already used by a package size, without calling Open Pet Food Facts', async () => {
    const { importService, client, imports } = service({
      usedBy: { id: 5, ean: '03700260215691', product: { id: 12, name: 'Mini Senior' } },
    });

    await expect(importService.fetch(ULTIMA.barcode)).rejects.toMatchObject({
      status: 409,
      code: 'BARCODE_ALREADY_USED',
      detail: 'This barcode is already used by the product "Mini Senior".',
    });
    expect(client.fetchProduct).not.toHaveBeenCalled();
    expect(imports.create).not.toHaveBeenCalled();
  });

  it('stores the raw response as a pending import and returns the proposal', async () => {
    const { importService, imports } = service();

    const result = await importService.fetch(ULTIMA.barcode);

    expect(imports.create).toHaveBeenCalledWith({
      barcode: ULTIMA.barcode,
      apiVersion: 'v3.5',
      requestUrl: 'https://world.openpetfoodfacts.org/api/v3.5/product/3700260215691',
      payload: fixture(ULTIMA.file),
    });
    expect(result).toMatchObject({
      id: IMPORT_ID,
      barcode: ULTIMA.barcode,
      status: 'pending',
      fetchedAt: '2026-12-10T14:05:00.000Z',
      proposal: { brandId: 7, name: 'Aliment pour chien Ultima Spécial Mini Senior (1-10kg)' },
    });
  });

  it('stores nothing when Open Pet Food Facts gives no product', async () => {
    const error = Object.assign(new Error('unknown'), { status: 422, code: 'UNKNOWN_BARCODE' });
    const { importService, imports } = service({ fetchProduct: vi.fn().mockRejectedValue(error) });

    await expect(importService.fetch('3999999999990')).rejects.toBe(error);
    expect(imports.create).not.toHaveBeenCalled();
  });

  it('creates the product unverified with its Open Pet Food Facts source, then links the import (RG-19)', async () => {
    const { importService, productService, imports } = service();

    const product = await importService.createProduct({ importId: IMPORT_ID, ...completed });

    expect(productService.create).toHaveBeenCalledWith({
      ...completed,
      verificationStatus: 'unverified',
      sources: [
        {
          sourceType: 'open_pet_food_facts',
          url: 'https://world.openpetfoodfacts.org/product/3700260215691',
          consultedOn: '2026-12-10',
          externalId: '3700260215691',
        },
      ],
    });
    expect(imports.markMapped).toHaveBeenCalledWith(IMPORT_ID, 42);
    expect(product.id).toBe(42);
  });

  it('keeps the Open Pet Food Facts source sent by the form', async () => {
    const { importService, productService } = service();
    const source = { sourceType: 'open_pet_food_facts', consultedOn: '2026-12-10', externalId: '3700260215691' };

    await importService.createProduct({ importId: IMPORT_ID, ...completed, sources: [source] });

    expect(productService.create.mock.calls[0][0].sources).toEqual([source]);
  });

  it('refuses an unknown import, or one already saved or discarded', async () => {
    const unknown = service({ stored: null });
    await expect(unknown.importService.createProduct({ importId: IMPORT_ID, ...completed })).rejects.toMatchObject({
      status: 400,
      errors: [{ field: 'importId', message: 'Unknown import.' }],
    });

    const mapped = service({ stored: record(ULTIMA, { status: 'mapped', productId: 41, mappedAt: FETCHED_AT }) });
    await expect(mapped.importService.createProduct({ importId: IMPORT_ID, ...completed })).rejects.toMatchObject({
      status: 409,
      code: 'IMPORT_NOT_PENDING',
    });
    expect(mapped.productService.create).not.toHaveBeenCalled();
  });

  it('keeps the product created when the import cannot be linked, and logs the error', async () => {
    const { importService, logger } = service({ markMapped: vi.fn().mockRejectedValue(new Error('MongoDB down')) });

    await expect(importService.createProduct({ importId: IMPORT_ID, ...completed })).resolves.toMatchObject({ id: 42 });
    expect(logger.error).toHaveBeenCalledOnce();
  });

  it('discards a pending import, and only a pending one', async () => {
    const pending = service();
    await expect(pending.importService.reject(IMPORT_ID)).resolves.toMatchObject({ id: IMPORT_ID });
    expect(pending.imports.markRejected).toHaveBeenCalledWith(IMPORT_ID);

    const mapped = service({ stored: record(ULTIMA, { status: 'mapped', productId: 41, mappedAt: FETCHED_AT }) });
    await expect(mapped.importService.reject(IMPORT_ID)).rejects.toMatchObject({
      status: 409,
      code: 'IMPORT_NOT_PENDING',
    });

    const unknown = service({ stored: null });
    await expect(unknown.importService.reject(IMPORT_ID)).rejects.toMatchObject({ status: 404 });
  });
});
