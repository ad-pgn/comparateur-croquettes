import { isOutdated, pricePerKg, todayInFrance } from '../calculators/prices.js';
import { NotFoundError } from '../errors/AppError.js';

/** Words of a search: at most 10, so a long text cannot make a heavy query. */
const MAX_WORDS = 10;

/** Slug of a product: lower-case letters and digits separated by hyphens (see the product schemas). */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Products of the public pages (milestone M5). Only published products are shown (RG-09); the prices are the
 * current ones, with their calculated values (RG-05, RG-06).
 */
export class PublicProductService {
  /** @type {import('../repositories/PublicProductRepository.js').PublicProductRepository} */
  #products;

  /** @type {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct' | 'findLatestOfProducts' | 'findAllOfProduct'>} */
  #prices;

  /** @type {() => Date} */
  #now;

  /**
   * @param {object} deps
   * @param {import('../repositories/PublicProductRepository.js').PublicProductRepository} deps.publicProductRepository
   * @param {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct' | 'findLatestOfProducts' | 'findAllOfProduct'>} deps.priceRecordRepository
   * @param {() => Date} [deps.now] Current time (tests).
   */
  constructor({ publicProductRepository, priceRecordRepository, now = () => new Date() }) {
    this.#products = publicProductRepository;
    this.#prices = priceRecordRepository;
    this.#now = now;
  }

  /**
   * Search of the published products (US-01), filtered (US-02), sorted (US-04) and paginated. Each card gives the lowest current price
   * per kg of the product, with the seller and the date of that price (RG-05, RG-06).
   *
   * @param {object} query Validated query (`productSearchSchema`).
   * @param {string} [query.q]
   * @param {string} query.sort
   * @param {number} query.page
   * @param {number} query.pageSize
   * @returns {Promise<import('../repositories/pagination.js').Page<object>>}
   */
  async search({ q, sort, page, pageSize, ...filters }) {
    const words = (q ?? '').split(/\s+/).filter(Boolean).slice(0, MAX_WORDS);
    const { ids, meta } = await this.#products.searchPublished({ words, filters, sort, page, pageSize });
    const [cards, records] = await Promise.all([this.#products.findCards(ids), this.#prices.findLatestOfProducts(ids)]);

    const today = todayInFrance(this.#now());
    const items = cards.map((card) => {
      const prices = records
        .filter((record) => record.productId === card.id)
        .map(({ seller, price, recordedOn, netWeightG }) => ({
          pricePerKg: pricePerKg(price, netWeightG),
          price,
          netWeightG,
          seller: { name: seller.name },
          recordedOn,
          isOutdated: isOutdated(recordedOn, today),
        }))
        // The cheapest per kg; for the same price per kg, the most recent record.
        .sort((a, b) => a.pricePerKg - b.pricePerKg || b.recordedOn.localeCompare(a.recordedOn));
      return { ...card, bestPrice: prices[0] ?? null };
    });
    return { items, meta };
  }

  /**
   * Page of a published product (US-05): every package size with its current prices, cheapest per kg first, and its
   * price history (US-C3): every record, oldest first.
   *
   * @param {string} slug
   * @throws {NotFoundError} Unknown slug, or product not published: the same answer, so a draft cannot be detected.
   */
  async get(slug) {
    const product = SLUG.test(slug) && slug.length <= 220 ? await this.#products.findPublishedBySlug(slug) : null;
    if (!product) {
      throw new NotFoundError('This product does not exist or is not published.');
    }

    const today = todayInFrance(this.#now());
    const [records, history] = await Promise.all([
      this.#prices.findLatestOfProduct(product.id),
      this.#prices.findAllOfProduct(product.id),
    ]);
    const packagings = product.packagings.map(({ id, netWeightG, ean }) => ({
      netWeightG,
      ean,
      prices: records
        .filter((record) => record.packagingId === id)
        .map(({ seller, price, priceType, recordedOn, url }) => ({
          seller,
          price,
          priceType,
          recordedOn,
          url,
          pricePerKg: pricePerKg(price, netWeightG),
          isOutdated: isOutdated(recordedOn, today),
        }))
        .sort((a, b) => a.pricePerKg - b.pricePerKg || a.seller.name.localeCompare(b.seller.name, 'fr')),
      history: history
        .filter((record) => record.packagingId === id)
        .map(({ seller, price, priceType, recordedOn }) => ({
          recordedOn,
          seller: { id: seller.id, name: seller.name },
          price,
          priceType,
          pricePerKg: pricePerKg(price, netWeightG),
        })),
    }));
    return { ...product, packagings };
  }
}
