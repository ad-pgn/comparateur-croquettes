import { afterAll, afterEach, describe, expect, it } from 'vitest';
import { IMPORT_COLLECTION, ImportRepository } from '../../src/repositories/ImportRepository.js';
import { openDatabases } from './databases.js';

// Barcode reserved for the tests: every document using it is deleted after each test.
const TEST_BARCODE = '00000000';

const databases = openDatabases();
const repository = new ImportRepository({ db: databases.mongoDb });

function newImport(overrides = {}) {
  return {
    barcode: TEST_BARCODE,
    apiVersion: 'v3.5',
    requestUrl: `https://world.openpetfoodfacts.org/api/v3.5/product/${TEST_BARCODE}`,
    payload: { code: TEST_BARCODE, product: { product_type: 'petfood' } },
    ...overrides,
  };
}

afterEach(async () => {
  await databases.mongoDb.collection(IMPORT_COLLECTION).deleteMany({ barcode: TEST_BARCODE });
});

afterAll(async () => {
  await databases.close();
});

describe('ImportRepository (MongoDB, application user)', () => {
  it('stores a raw response as a pending import and reads it back', async () => {
    const created = await repository.create(newImport());

    expect(created).toMatchObject({ barcode: TEST_BARCODE, status: 'pending', productId: null, mappedAt: null });
    expect(await repository.findById(created.id)).toEqual(created);
  });

  it('finds the latest import of a barcode', async () => {
    await repository.create(newImport({ fetchedAt: new Date('2026-10-01T10:00:00Z') }));
    const latest = await repository.create(newImport({ fetchedAt: new Date('2026-11-01T10:00:00Z') }));

    expect((await repository.findLatestByBarcode(TEST_BARCODE)).id).toBe(latest.id);
  });

  it('returns null for an unknown or malformed id', async () => {
    expect(await repository.findById('000000000000000000000000')).toBeNull();
    expect(await repository.findById('not-an-id')).toBeNull();
  });

  it('links a pending import to its product, or discards it, only once', async () => {
    const mapped = await repository.create(newImport());
    const mappedAt = new Date('2026-12-10T15:00:00Z');

    expect(await repository.markMapped(mapped.id, 42, mappedAt)).toBe(true);
    expect(await repository.findById(mapped.id)).toMatchObject({ status: 'mapped', productId: 42, mappedAt });
    expect(await repository.markMapped(mapped.id, 43)).toBe(false);
    expect(await repository.markRejected(mapped.id)).toBe(false);

    const rejected = await repository.create(newImport());
    expect(await repository.markRejected(rejected.id)).toBe(true);
    expect(await repository.findById(rejected.id)).toMatchObject({ status: 'rejected', productId: null });
    expect(await repository.markRejected('not-an-id')).toBe(false);
  });

  it('is protected by the collection validator', async () => {
    await expect(repository.create(newImport({ barcode: '12AB' }))).rejects.toMatchObject({ code: 121 });
  });

  it('cannot drop the collection (least privilege)', async () => {
    await expect(databases.mongoDb.collection(IMPORT_COLLECTION).drop()).rejects.toMatchObject({ code: 13 });
  });
});
