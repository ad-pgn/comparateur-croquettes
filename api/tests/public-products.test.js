import { describe, expect, it, vi } from 'vitest';
import { PublicProductService } from '../src/services/PublicProductService.js';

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

function service({ product = PRODUCT } = {}) {
  const publicProductRepository = {
    findPublishedBySlug: vi.fn(async (slug) => (slug === product?.slug ? product : null)),
  };
  const priceRecordRepository = { findLatestOfProduct: vi.fn(async () => RECORDS) };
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
      },
      {
        netWeightG: 15000,
        ean: '3182550846127',
        prices: [
          expect.objectContaining({ seller: { name: 'Animalis' }, pricePerKg: 4.47, isOutdated: false }),
          // 131 days old: to update.
          expect.objectContaining({ seller: { name: 'Zooplus' }, pricePerKg: 4.6, isOutdated: true }),
        ],
      },
    ]);
    // The ids of the package sizes stay inside the API.
    expect(product.packagings[0]).not.toHaveProperty('id');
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
