import { describe, expect, it, vi } from 'vitest';
import { extremes } from '../src/calculators/comparison.js';
import { dryMatterValue, dryMatterValues } from '../src/calculators/nutrition.js';
import { PublicProductService } from '../src/services/PublicProductService.js';
import { compareQuerySchema, productSearchSchema } from '../src/validation/public.js';

/** Published product as the repository returns it (prices apart). */
const PRODUCT = {
  id: 12,
  slug: 'marque-a-maxi-adult',
  name: 'Maxi Adult',
  constituents: [{ code: 'protein', name: 'Protéines brutes', unit: '%', displayOrder: 1, amount: 26 }],
  packagings: [
    { id: 1, netWeightG: 4000, ean: null },
    { id: 2, netWeightG: 15000, ean: '3182550846127' },
  ],
};

/** Latest records: two sellers for 15 kg, one of them older than 90 days. */
const RECORDS = [
  { packagingId: 2, seller: { name: 'Zooplus' }, price: 68.99, priceType: 'retailer', recordedOn: '2026-08-01' },
  { packagingId: 1, seller: { name: 'Zooplus' }, price: 28.49, priceType: 'retailer', recordedOn: '2026-12-01' },
  { packagingId: 2, seller: { name: 'Animalis' }, price: 66.99, priceType: 'retailer', recordedOn: '2026-12-01' },
].map((record) => ({ ...record, url: 'https://www.exemple.fr/produit' }));

/** Every record, oldest first, as the repository returns them: the 15 kg bag was cheaper at Zooplus in the spring. */
const ZOOPLUS = { id: 3, name: 'Zooplus' };
const HISTORY = [
  { packagingId: 2, seller: ZOOPLUS, price: 64.99, priceType: 'retailer', recordedOn: '2026-04-02' },
  { packagingId: 2, seller: ZOOPLUS, price: 68.99, priceType: 'retailer', recordedOn: '2026-08-01' },
  { packagingId: 1, seller: ZOOPLUS, price: 28.49, priceType: 'retailer', recordedOn: '2026-12-01' },
  {
    packagingId: 2,
    seller: { id: 5, name: 'Animalis' },
    price: 66.99,
    priceType: 'retailer',
    recordedOn: '2026-12-01',
  },
];

function service({ product = PRODUCT } = {}) {
  const publicProductRepository = {
    findPublishedBySlug: vi.fn(async (slug) => (slug === product?.slug ? product : null)),
  };
  const priceRecordRepository = {
    findLatestOfProduct: vi.fn(async () => RECORDS),
    findAllOfProduct: vi.fn(async () => HISTORY),
  };
  const publicProductService = new PublicProductService({
    publicProductRepository,
    priceRecordRepository,
    now: () => new Date('2026-12-10T10:00:00Z'),
  });
  return { publicProductService, publicProductRepository };
}

describe('PublicProductService (US-05)', () => {
  it('gives each package size its current prices, cheapest per kg first (RG-05, RG-06)', async () => {
    const { publicProductService } = service();

    const product = await publicProductService.get('marque-a-maxi-adult');

    expect(product.packagings).toEqual([
      {
        netWeightG: 4000,
        ean: null,
        prices: [expect.objectContaining({ seller: { name: 'Zooplus' }, pricePerKg: 7.12, isOutdated: false })],
        history: expect.any(Array),
      },
      {
        netWeightG: 15000,
        ean: '3182550846127',
        prices: [
          expect.objectContaining({ seller: { name: 'Animalis' }, pricePerKg: 4.47, isOutdated: false }),
          // 131 days old: to update.
          expect.objectContaining({ seller: { name: 'Zooplus' }, pricePerKg: 4.6, isOutdated: true }),
        ],
        history: expect.any(Array),
      },
    ]);
    // The ids of the package sizes and the display order of the constituents stay inside the API.
    expect(product.packagings[0]).not.toHaveProperty('id');
    expect(product.constituents).toEqual([
      // No moisture declared: no value on dry matter (RG-07).
      { code: 'protein', name: 'Protéines brutes', unit: '%', amount: 26, dryMatterAmount: null },
    ]);
  });

  it('gives each package size its price history, oldest first, with the price per kg (US-C3)', async () => {
    const { publicProductService } = service();

    const { packagings } = await publicProductService.get('marque-a-maxi-adult');

    expect(packagings[0].history).toEqual([
      {
        recordedOn: '2026-12-01',
        seller: { id: 3, name: 'Zooplus' },
        price: 28.49,
        priceType: 'retailer',
        pricePerKg: 7.12,
      },
    ]);
    expect(packagings[1].history).toEqual([
      {
        recordedOn: '2026-04-02',
        seller: { id: 3, name: 'Zooplus' },
        price: 64.99,
        priceType: 'retailer',
        pricePerKg: 4.33,
      },
      {
        recordedOn: '2026-08-01',
        seller: { id: 3, name: 'Zooplus' },
        price: 68.99,
        priceType: 'retailer',
        pricePerKg: 4.6,
      },
      {
        recordedOn: '2026-12-01',
        seller: { id: 5, name: 'Animalis' },
        price: 66.99,
        priceType: 'retailer',
        pricePerKg: 4.47,
      },
    ]);
  });

  it('answers 404 for an unknown or unpublished slug, and does not even look up a malformed one', async () => {
    const { publicProductService, publicProductRepository } = service();

    await expect(publicProductService.get('marque-a-brouillon')).rejects.toMatchObject({ status: 404 });
    for (const slug of ['Maxi Adult', '../admin', 'a'.repeat(221)]) {
      await expect(publicProductService.get(slug)).rejects.toMatchObject({ status: 404 });
    }
    expect(publicProductRepository.findPublishedBySlug).toHaveBeenCalledTimes(1);
  });
});

describe('Search of the published products (US-01, US-04)', () => {
  it('accepts a search of at least 2 characters, an empty one, and the sorts of US-04', () => {
    expect(productSearchSchema.parse({})).toEqual({ page: 1, pageSize: 20, sort: 'name' });
    expect(productSearchSchema.parse({ q: '  ', sort: '-pricePerKg' })).toEqual({
      page: 1,
      pageSize: 20,
      sort: '-pricePerKg',
    });
    expect(productSearchSchema.parse({ q: ' maxi ', sort: '-protein' }).q).toBe('maxi');
    for (const query of [{ q: 'a' }, { q: ['maxi', 'adult'] }, { q: 'x'.repeat(101) }, { sort: 'price' }]) {
      expect(productSearchSchema.safeParse(query).success).toBe(false);
    }
  });

  it('reads the filters of US-02 from the query string', () => {
    expect(
      productSearchSchema.parse({
        brand: '3,7,3',
        lifeStage: '2',
        grainFree: 'true',
        range: ['protein:25:30', 'fat::15.5'],
        maxPricePerKg: '8.5',
        excludeIngredients: '8,41',
        excludeFunctionalGroups: 'colorants, conservateurs',
      }),
    ).toEqual({
      page: 1,
      pageSize: 20,
      sort: 'name',
      brand: [3, 7],
      lifeStage: [2],
      grainFree: true,
      range: [
        { code: 'protein', min: 25, max: 30 },
        { code: 'fat', min: null, max: 15.5 },
      ],
      maxPricePerKg: 8.5,
      excludeIngredients: [8, 41],
      excludeFunctionalGroups: ['colorants', 'conservateurs'],
    });
    expect(productSearchSchema.parse({ range: 'ash:5:' }).range).toEqual([{ code: 'ash', min: 5, max: null }]);
    for (const query of [
      { brand: '0' },
      { brand: '3,,7' },
      { need: Array.from({ length: 51 }, (_, index) => index + 1).join(',') },
      { range: 'energy:1:2' },
      { range: 'protein:a:b' },
      { range: 'protein:1:2:3' },
      { maxPricePerKg: '-1' },
    ]) {
      expect(productSearchSchema.safeParse(query).success).toBe(false);
    }
  });

  it('searches with the words of the text, and gives each card its cheapest current price per kg', async () => {
    const card = (id) => ({ id, slug: `produit-${id}`, name: `Produit ${id}` });
    const publicProductRepository = {
      searchPublished: vi.fn(async () => ({
        ids: [7, 8],
        meta: { page: 1, pageSize: 20, totalItems: 2, totalPages: 1 },
      })),
      findCards: vi.fn(async (ids) => ids.map(card)),
    };
    const record = (productId, sellerName, price, netWeightG, recordedOn) => ({
      productId,
      seller: { name: sellerName, websiteUrl: null },
      price,
      netWeightG,
      recordedOn,
    });
    const priceRecordRepository = {
      findLatestOfProducts: vi.fn(async () => [
        record(7, 'Zooplus', 68.99, 15000, '2026-08-01'),
        record(7, 'Animalis', 28.49, 4000, '2026-12-01'),
        record(7, 'Maxi Zoo', 69, 15000, '2026-12-05'),
      ]),
    };
    const publicProductService = new PublicProductService({
      publicProductRepository,
      priceRecordRepository,
      now: () => new Date('2026-12-10T10:00:00Z'),
    });

    const { items, meta } = await publicProductService.search({
      q: 'royal   canin maxi',
      lifeStage: [2],
      sort: 'pricePerKg',
      page: 1,
      pageSize: 20,
    });

    expect(publicProductRepository.searchPublished).toHaveBeenCalledWith({
      words: ['royal', 'canin', 'maxi'],
      filters: { lifeStage: [2] },
      sort: 'pricePerKg',
      page: 1,
      pageSize: 20,
    });
    expect(meta.totalItems).toBe(2);
    expect(items).toEqual([
      {
        ...card(7),
        // 68.99 € for 15 kg and 69 € for 15 kg both give 4.60 €/kg: the most recent record is shown.
        bestPrice: {
          pricePerKg: 4.6,
          price: 69,
          netWeightG: 15000,
          seller: { name: 'Maxi Zoo' },
          recordedOn: '2026-12-05',
          isOutdated: false,
        },
      },
      { ...card(8), bestPrice: null },
    ]);
  });
});

describe('Comparison of products (US-07, RG-12, RG-13)', () => {
  it('accepts 2 to 4 different products', () => {
    expect(compareQuerySchema.parse({ ids: '12,15,21' })).toEqual({ ids: [12, 15, 21] });
    for (const ids of ['12', '12,15,21,30,31', '12,12', '12,a', '0,3']) {
      expect(compareQuerySchema.safeParse({ ids }).success).toBe(false);
    }
    expect(compareQuerySchema.safeParse({ ids: '12,15', sort: 'name' }).success).toBe(false);
  });

  it('marks the highest and the lowest value of a row, without the products that have none', () => {
    expect(extremes([26, 30, null, 21.5])).toEqual([null, 'highest', null, 'lowest']);
    expect(extremes([30, 30, 25])).toEqual(['highest', 'highest', 'lowest']);
    // Fewer than 2 values, or all equal: nothing to point out.
    expect(extremes([12, undefined])).toEqual([null, null]);
    expect(extremes([8, 8])).toEqual([null, null]);
  });

  it('puts the products side by side, with their lowest price per kg and the marks of each row', async () => {
    const product = (id, name, constituents, extra = {}) => ({
      id,
      slug: `marque-a-${id}`,
      name,
      brand: { name: 'Marque A', slug: 'marque-a', websiteUrl: null },
      productLine: { name: 'Essentielle', slug: 'essentielle' },
      lifeStages: ['Adulte'],
      bodySizes: [],
      specificNeeds: [],
      grainFree: false,
      verificationStatus: 'verified',
      ingredients: [
        { name: 'Poulet', labelWording: 'poulet (26 %)' },
        { name: 'Riz', labelWording: null },
        { name: 'Maïs', labelWording: 'maïs' },
        { name: 'Pois', labelWording: 'pois' },
      ],
      constituents,
      additives: [],
      sources: [{ consultedOn: '2026-10-17' }, { consultedOn: '2026-11-02' }],
      ...extra,
    });
    const protein = (amount) => ({ code: 'protein', name: 'Protéines brutes', unit: '%', displayOrder: 1, amount });
    const energy = { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg', displayOrder: 10, amount: 3800 };
    const publicProductRepository = {
      findPublishedByIds: vi.fn(async () => [
        product(15, 'Maxi Adult', [protein(26), energy], {
          additives: [{ functionalGroup: 'conservateurs' }, { functionalGroup: null }],
        }),
        product(12, 'Mini Adult', [protein(30)], { sources: [] }),
      ]),
    };
    const latest = (productId, price, netWeightG, recordedOn) => ({
      productId,
      price,
      netWeightG,
      recordedOn,
      seller: { name: 'Zooplus', websiteUrl: null },
    });
    const priceRecordRepository = {
      findLatestOfProducts: vi.fn(async () => [
        latest(15, 68.99, 15000, '2026-08-01'),
        latest(15, 28.49, 4000, '2026-12-01'),
        latest(12, 21.99, 3000, '2026-12-01'),
      ]),
    };
    const publicProductService = new PublicProductService({
      publicProductRepository,
      priceRecordRepository,
      now: () => new Date('2026-12-10T10:00:00Z'),
    });

    const comparison = await publicProductService.compare([15, 99, 12]);

    expect(publicProductRepository.findPublishedByIds).toHaveBeenCalledWith([15, 99, 12]);
    expect(comparison.unavailableIds).toEqual([99]);
    expect(comparison.constituents).toEqual([
      { code: 'protein', name: 'Protéines brutes', unit: '%' },
      { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg' },
    ]);
    const [maxi, mini] = comparison.products;
    expect(maxi).toMatchObject({
      id: 15,
      brand: { name: 'Marque A', slug: 'marque-a' },
      hasColorants: false,
      hasPreservatives: true,
      // The wording of the label, the name otherwise; 3 at most.
      firstIngredients: ['poulet (26 %)', 'Riz', 'maïs'],
      constituents: { protein: { amount: 26, mark: 'lowest' }, energy: { amount: 3800, mark: null } },
      // 4,60 €/kg for 15 kg, older than 90 days, against 7,12 €/kg for 4 kg.
      bestPrice: { pricePerKg: 4.6, netWeightG: 15000, isOutdated: true, mark: 'lowest' },
      consultedOn: '2026-11-02',
    });
    expect(mini).toMatchObject({
      constituents: { protein: { amount: 30, mark: 'highest' } },
      bestPrice: { pricePerKg: 7.33, mark: 'highest' },
      consultedOn: null,
    });
    expect(maxi.brand).not.toHaveProperty('websiteUrl');
  });
});

describe('Values on dry matter (US-08, RG-07)', () => {
  it('calculates value × 100 ÷ (100 − moisture), rounded to 2 decimals for a % and to the unit for the energy', () => {
    expect(dryMatterValue(26, 8, '%')).toBe(28.26);
    expect(dryMatterValue(3724, 8, 'kcal/kg')).toBe(4048);
    expect(dryMatterValue(10, 0, '%')).toBe(10);
    // Without a usable moisture, nothing is calculated.
    for (const moisture of [null, undefined, -1, 100]) {
      expect(dryMatterValue(26, moisture, '%')).toBeNull();
    }
  });

  it('gives no value on dry matter to the moisture itself, nor to a product without declared moisture', () => {
    const values = dryMatterValues([
      { code: 'protein', unit: '%', amount: 26 },
      { code: 'moisture', unit: '%', amount: 10 },
      { code: 'energy', unit: 'kcal/kg', amount: 3600 },
    ]);

    expect(Object.fromEntries(values)).toEqual({ protein: 28.89, moisture: null, energy: 4000 });
    expect(dryMatterValues([{ code: 'protein', unit: '%', amount: 26 }]).get('protein')).toBeNull();
  });

  it('marks the rows on dry matter apart, among the products whose moisture is declared', async () => {
    const constituent = (code, amount, unit = '%') => ({ code, name: code, unit, displayOrder: 1, amount });
    const product = (id, constituents) => ({
      id,
      slug: `p-${id}`,
      name: `P${id}`,
      brand: { name: 'Marque A', slug: 'marque-a' },
      productLine: { name: 'Essentielle', slug: 'essentielle' },
      lifeStages: [],
      bodySizes: [],
      specificNeeds: [],
      grainFree: false,
      verificationStatus: 'verified',
      ingredients: [],
      constituents,
      additives: [],
      sources: [],
    });
    const publicProductService = new PublicProductService({
      publicProductRepository: {
        findPublishedByIds: vi.fn(async () => [
          // 26 % at 8 % of moisture: 28.26 % on dry matter.
          product(1, [constituent('protein', 26), constituent('moisture', 8)]),
          // 25 % at 20 % of moisture (a wetter food): 31.25 % on dry matter.
          product(2, [constituent('protein', 25), constituent('moisture', 20)]),
          // 30 % as fed, moisture not declared: highest as fed, left out on dry matter.
          product(3, [constituent('protein', 30)]),
        ]),
      },
      priceRecordRepository: { findLatestOfProducts: vi.fn(async () => []) },
    });

    const { products } = await publicProductService.compare([1, 2, 3]);

    expect(products.map((item) => item.constituents.protein)).toEqual([
      { amount: 26, mark: null, dryMatter: { amount: 28.26, mark: 'lowest' } },
      { amount: 25, mark: 'lowest', dryMatter: { amount: 31.25, mark: 'highest' } },
      { amount: 30, mark: 'highest', dryMatter: null },
    ]);
    expect(products[0].constituents.moisture).toEqual({ amount: 8, mark: 'lowest', dryMatter: null });
  });
});
