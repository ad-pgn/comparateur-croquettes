import { describe, expect, it, vi } from 'vitest';
import { BrandService } from '../src/services/BrandService.js';
import { slugify } from '../../shared/slug.js';
import {
  brandCreateSchema,
  brandUpdateSchema,
  productLineCreateSchema,
  productLineListSchema,
  productLineUpdateSchema,
} from '../src/validation/brands.js';

describe('slugify', () => {
  it('writes a URL-friendly name: lower case, no accents, hyphens', () => {
    expect(slugify('Croquettes Nature & Santé')).toBe('croquettes-nature-sante');
    expect(slugify('  Œuf -- bœuf  ')).toBe('oeuf-boeuf');
    expect(slugify('Pro Plan')).toBe('pro-plan');
  });

  it('gives an empty slug when there is no letter or digit, and respects the length of the column', () => {
    expect(slugify('!!!')).toBe('');
    expect(slugify(`${'a'.repeat(119)} b`)).toBe('a'.repeat(119));
  });
});

describe('Brand and product line schemas', () => {
  it('accepts a brand with or without website, and stores an empty address as null', () => {
    expect(brandCreateSchema.parse({ name: ' Exemple ' })).toEqual({ name: 'Exemple' });
    expect(brandCreateSchema.parse({ name: 'Exemple', websiteUrl: '' })).toEqual({ name: 'Exemple', websiteUrl: null });
    expect(brandCreateSchema.parse({ name: 'Exemple', websiteUrl: 'https://www.exemple.fr' }).websiteUrl).toBe(
      'https://www.exemple.fr',
    );
  });

  it('refuses an address that is not a web address', () => {
    for (const websiteUrl of ['exemple.fr', 'javascript:alert(1)', 'ftp://exemple.fr']) {
      expect(brandCreateSchema.safeParse({ name: 'Exemple', websiteUrl }).success).toBe(false);
    }
  });

  it('refuses a name without letter or digit, and an empty update', () => {
    expect(brandCreateSchema.safeParse({ name: '!!!' }).error.issues[0].message).toBe(
      'Must contain at least one letter or digit.',
    );
    expect(brandUpdateSchema.safeParse({}).success).toBe(false);
  });

  it('chooses the brand of a product line at creation only', () => {
    expect(productLineCreateSchema.parse({ name: 'Adulte', brandId: 3 })).toEqual({ name: 'Adulte', brandId: 3 });
    expect(productLineUpdateSchema.safeParse({ name: 'Adulte', brandId: 4 }).success).toBe(false);
  });

  it('filters the product lines of one brand', () => {
    expect(productLineListSchema.parse({ brand: '3' })).toMatchObject({ brand: 3, sort: 'name', page: 1 });
  });
});

/** Service with a repository whose methods are spies. */
function serviceWith(repository) {
  return { service: new BrandService({ brandRepository: repository }), repository };
}

describe('BrandService', () => {
  it('makes the slug from the name, at creation and when the name changes', async () => {
    const { service, repository } = serviceWith({
      createBrand: vi.fn(async (values) => ({ id: 1, ...values })),
      findBrand: vi.fn(async () => ({ id: 1, productCount: 0 })),
      updateBrand: vi.fn(async (id, values) => ({ id, ...values })),
    });

    await service.createBrand({ name: 'Nature & Santé' });
    await service.updateBrand(1, { name: 'Nature Santé Plus' });
    await service.updateBrand(1, { websiteUrl: null });

    expect(repository.createBrand).toHaveBeenCalledWith({ name: 'Nature & Santé', slug: 'nature-sante' }, undefined);
    expect(repository.updateBrand).toHaveBeenNthCalledWith(1, 1, {
      name: 'Nature Santé Plus',
      slug: 'nature-sante-plus',
    });
    expect(repository.updateBrand).toHaveBeenNthCalledWith(2, 1, { websiteUrl: null });
  });

  it('refuses to delete a brand used by products, with their number', async () => {
    const { service, repository } = serviceWith({
      findBrand: vi.fn(async () => ({ id: 1, productCount: 4 })),
      deleteBrand: vi.fn(),
    });

    await expect(service.deleteBrand(1)).rejects.toMatchObject({
      status: 409,
      code: 'REFERENCE_IN_USE',
      detail: 'This brand is used by 4 products and cannot be deleted.',
    });
    expect(repository.deleteBrand).not.toHaveBeenCalled();
  });

  it('refuses a product line for a brand that does not exist', async () => {
    const { service } = serviceWith({ findBrand: vi.fn(async () => null) });

    await expect(service.createProductLine({ name: 'Adulte', brandId: 99 })).rejects.toMatchObject({
      status: 400,
      errors: [{ field: 'brandId', message: 'Unknown brand.' }],
    });
  });

  it('answers 404 for a brand or a line that does not exist', async () => {
    const { service } = serviceWith({ findBrand: vi.fn(async () => null), findProductLine: vi.fn(async () => null) });

    await expect(service.getBrand(5)).rejects.toMatchObject({ status: 404 });
    await expect(service.deleteProductLine(5)).rejects.toMatchObject({ status: 404 });
  });
});
