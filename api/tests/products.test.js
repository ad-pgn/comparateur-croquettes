import { describe, expect, it, vi } from 'vitest';
import { ProductService } from '../src/services/ProductService.js';
import { isValidGtin } from '../../shared/gtin.js';
import { productCreateSchema, productListSchema, productUpdateSchema } from '../src/validation/products.js';

const minimal = { productLineId: 1, speciesId: 1, foodTypeId: 1, name: 'Adulte grand chien' };

/** Paths and messages of the errors of a schema, e.g. `ingredients.1.ingredientId: Already listed above.` */
function issues(schema, value) {
  return schema.safeParse(value).error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`);
}

describe('isValidGtin', () => {
  it('accepts barcodes whose check digit is right', () => {
    for (const code of ['3182550846127', '4006381333931', '96385074', '036000291452']) {
      expect(isValidGtin(code)).toBe(true);
    }
  });

  it('refuses a wrong check digit, letters or a wrong length', () => {
    for (const code of ['3182550846128', '318255084612A', '123', '31825508461270']) {
      expect(isValidGtin(code)).toBe(false);
    }
  });
});

describe('Product schemas (US-17)', () => {
  it('only requires what a draft needs, and fills the lists with empty ones', () => {
    expect(productCreateSchema.parse(minimal)).toEqual({
      ...minimal,
      grainFree: false,
      verificationStatus: 'unverified',
      lifeStageIds: [],
      bodySizeIds: [],
      specificNeedIds: [],
      ingredients: [],
      constituents: [],
      additives: [],
      packagings: [],
      sources: [],
    });
  });

  it('refuses repeated items, wrong numbers and dates in the future, with the path of each field', () => {
    expect(
      issues(productCreateSchema, {
        ...minimal,
        lifeStageIds: [2, 2],
        ingredients: [{ ingredientId: 3, percentage: 26.555 }, { ingredientId: 3 }],
        constituents: [{ constituentId: 1, amount: -1 }],
        packagings: [{ netWeightG: 1.5 }, { netWeightG: 4000, ean: '3182550846128' }],
        sources: [{ sourceType: 'label', consultedOn: '2999-01-01' }],
      }),
    ).toEqual([
      'lifeStageIds: Must not contain the same item twice.',
      'ingredients.0.percentage: Must have at most 2 decimal places.',
      'ingredients.1.ingredientId: Already listed above.',
      'constituents.0.amount: Must be at least 0.',
      'packagings.0.netWeightG: Must be a whole number of grams.',
      'packagings.1.ean: Must be a valid barcode (8, 12, 13 or 14 digits).',
      'sources.0.consultedOn: Must not be in the future.',
    ]);
  });

  it('refuses a slug that is not made of lowercase words separated by hyphens', () => {
    expect(issues(productCreateSchema, { ...minimal, slug: 'Maxi Adult' })).toEqual([
      'slug: Must contain lowercase letters and digits separated by hyphens.',
    ]);
    expect(productCreateSchema.parse({ ...minimal, slug: 'marque-a-maxi-adult-2' }).slug).toBe('marque-a-maxi-adult-2');
  });

  it('refuses the same barcode twice in one product, and a status sent in the product', () => {
    const ean = '3182550846127';
    expect(
      issues(productCreateSchema, {
        ...minimal,
        packagings: [
          { netWeightG: 3000, ean },
          { netWeightG: 15000, ean },
        ],
      }),
    ).toEqual(['packagings.1.ean: Already listed above.']);
    // The status changes through its own route (US-21): it is an unknown field here.
    expect(productCreateSchema.safeParse({ ...minimal, status: 'published' }).error.issues[0].keys).toEqual(['status']);
  });

  it('requires the version read for an update (RG-18)', () => {
    expect(issues(productUpdateSchema, minimal)).toEqual(['version: Must be a whole number.']);
    expect(productUpdateSchema.parse({ ...minimal, version: 3 }).version).toBe(3);
  });

  it('lists the products most recently updated first, with the filters of E7', () => {
    expect(productListSchema.parse({ status: 'draft', brand: '2' })).toMatchObject({
      sort: '-updatedAt',
      status: 'draft',
      brand: 2,
    });
    expect(productListSchema.safeParse({ status: 'deleted' }).success).toBe(false);
  });
});

/** Service whose repository methods are spies. */
function serviceWith(overrides = {}) {
  const repository = {
    findMissingReferences: vi.fn(async () => []),
    findProductLine: vi.fn(async () => ({ id: 1, name: 'Essentielle', brand: { id: 1, name: 'Marque Ä' } })),
    create: vi.fn(async (values) => ({ id: 1, ...values })),
    replace: vi.fn(async (id, values) => ({ id, ...values })),
    findById: vi.fn(async () => null),
    ...overrides,
  };
  return { service: new ProductService({ productRepository: repository }), repository };
}

describe('ProductService', () => {
  it('proposes the slug from the brand and the name when the form sends none', async () => {
    const { service, repository } = serviceWith();

    await service.create(productCreateSchema.parse(minimal));
    await service.create(productCreateSchema.parse({ ...minimal, slug: 'mon-slug' }));

    expect(repository.create.mock.calls[0][0].slug).toBe('marque-a-adulte-grand-chien');
    expect(repository.create.mock.calls[1][0].slug).toBe('mon-slug');
  });

  it('refuses a product that refers to missing items, with their paths, and saves nothing', async () => {
    const missing = [{ field: 'ingredients.2.ingredientId', message: 'Unknown item.' }];
    const { service, repository } = serviceWith({ findMissingReferences: vi.fn(async () => missing) });

    await expect(service.replace(4, productUpdateSchema.parse({ ...minimal, version: 0 }))).rejects.toMatchObject({
      status: 400,
      errors: missing,
    });
    expect(repository.replace).not.toHaveBeenCalled();
  });

  it('answers 404 for a product that does not exist', async () => {
    const { service } = serviceWith();

    await expect(service.get(99)).rejects.toMatchObject({ status: 404 });
  });
});

describe('Product status schema (US-21)', () => {
  it('accepts the three statuses only', async () => {
    const { productStatusSchema } = await import('../src/validation/products.js');
    for (const status of ['draft', 'published', 'archived']) {
      expect(productStatusSchema.parse({ status })).toEqual({ status });
    }
    expect(productStatusSchema.safeParse({ status: 'deleted' }).success).toBe(false);
    expect(productStatusSchema.safeParse({ status: 'draft', version: 2 }).success).toBe(false);
  });
});
