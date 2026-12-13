import { describe, expect, it, vi } from 'vitest';
import { PublicProductService } from '../src/services/PublicProductService.js';
import { productSearchSchema } from '../src/validation/public.js';

/** Published product as the repository returns it (prices apart). */
const PRODUCT = {
  id: 12,
  slug: 'marque-a-maxi-adult',
  name: 'Maxi Adult',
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
    // The ids of the package sizes stay inside the API.
    expect(product.packagings[0]).not.toHaveProperty('id');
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
