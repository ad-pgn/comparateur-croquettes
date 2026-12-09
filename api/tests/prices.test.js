import { describe, expect, it, vi } from 'vitest';
import { daysBetween, isOutdated, outdatedBefore, pricePerKg, todayInFrance } from '../src/calculators/prices.js';
import { PriceRecordService } from '../src/services/PriceRecordService.js';
import { priceRecordCreateSchema, priceRecordListSchema } from '../src/validation/prices.js';

describe('pricePerKg (RG-05)', () => {
  it('divides the price by the weight in kg, rounded to the cent', () => {
    expect(pricePerKg(59.9, 12000)).toBe(4.99);
    expect(pricePerKg(68.99, 15000)).toBe(4.6);
    expect(pricePerKg(12.49, 2000)).toBe(6.25);
    expect(pricePerKg(3.5, 400)).toBe(8.75);
  });

  it('is not distorted by binary decimals', () => {
    // 1.15 € for 100 g: 11.50 €/kg, not 11.49 (1.15 * 10 = 11.499999… in binary).
    expect(pricePerKg(1.15, 100)).toBe(11.5);
  });
});

describe('Age of a price (RG-06)', () => {
  it('counts the days between two dates', () => {
    expect(daysBetween('2026-09-09', '2026-12-09')).toBe(91);
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('signals a record of more than 90 days, not one of exactly 90', () => {
    expect(isOutdated('2026-09-10', '2026-12-09')).toBe(false);
    expect(isOutdated('2026-09-09', '2026-12-09')).toBe(true);
    expect(outdatedBefore('2026-12-09')).toBe('2026-09-10');
  });

  it('takes the date of today in France', () => {
    // 23:30 UTC on 8 December is already 9 December in Paris.
    expect(todayInFrance(new Date('2026-12-08T23:30:00Z'))).toBe('2026-12-09');
  });
});

describe('Price record schemas (RG-03)', () => {
  const valid = {
    packagingId: 1,
    sellerId: 2,
    price: 59.9,
    priceType: 'retailer',
    recordedOn: '2026-10-17',
    url: 'https://www.exemple.fr/produit',
  };

  it('accepts a complete record, and refuses a price per kg sent by the client', () => {
    expect(priceRecordCreateSchema.parse(valid)).toEqual(valid);
    expect(priceRecordCreateSchema.safeParse({ ...valid, pricePerKg: 4.99 }).success).toBe(false);
  });

  it('refuses a free price, 3 decimals, an unknown type, a future date and a missing address', () => {
    const issues = (value) => priceRecordCreateSchema.safeParse(value).error.issues.map((issue) => issue.path[0]);
    expect(issues({ ...valid, price: 0 })).toEqual(['price']);
    expect(issues({ ...valid, price: 9.999 })).toEqual(['price']);
    expect(issues({ ...valid, priceType: 'promo' })).toEqual(['priceType']);
    expect(issues({ ...valid, recordedOn: '2999-01-01' })).toEqual(['recordedOn']);
    expect(issues({ ...valid, url: undefined })).toEqual(['url']);
  });

  it('lists the records to update with outdated=true', () => {
    expect(priceRecordListSchema.parse({ outdated: 'true' })).toMatchObject({ outdated: true, sort: '-recordedOn' });
    expect(priceRecordListSchema.safeParse({ outdated: 'yes' }).success).toBe(false);
  });
});

describe('PriceRecordService', () => {
  const stored = {
    id: 5,
    price: 59.9,
    priceType: 'retailer',
    recordedOn: '2026-08-01',
    url: 'https://www.exemple.fr/produit',
    isLatest: 1,
    seller: { id: 2, name: 'Truffaut' },
    packaging: {
      id: 9,
      netWeightG: 12000,
      product: {
        id: 3,
        name: 'Adulte',
        status: 'published',
        productLine: { id: 4, name: 'Essentielle', brand: { id: 1, name: 'Marque A' } },
      },
    },
  };

  it('adds the price per kg and the outdated flag, only for the latest record', async () => {
    const repository = { list: vi.fn(async () => ({ items: [stored, { ...stored, id: 4, isLatest: 0 }], meta: {} })) };
    const service = new PriceRecordService({ priceRecordRepository: repository, today: () => '2026-12-09' });

    const { items } = await service.list({ page: 1, pageSize: 20, sort: '-recordedOn' });

    expect(repository.list).toHaveBeenCalledWith(expect.anything(), '2026-09-10');
    expect(items[0]).toMatchObject({
      pricePerKg: 4.99,
      isLatest: true,
      isOutdated: true,
      product: { id: 3, brand: { name: 'Marque A' }, productLine: { name: 'Essentielle' } },
      packaging: { id: 9, netWeightG: 12000 },
    });
    expect(items[1]).toMatchObject({ isLatest: false, isOutdated: false });
  });

  it('refuses an unknown package size or seller, and saves nothing', async () => {
    const repository = {
      packagingExists: vi.fn(async () => false),
      sellerExists: vi.fn(async () => true),
      create: vi.fn(),
    };
    const service = new PriceRecordService({ priceRecordRepository: repository });

    await expect(service.create({ packagingId: 99, sellerId: 2 })).rejects.toMatchObject({
      status: 400,
      errors: [{ field: 'packagingId', message: 'Unknown package size.' }],
    });
    expect(repository.create).not.toHaveBeenCalled();
  });
});
