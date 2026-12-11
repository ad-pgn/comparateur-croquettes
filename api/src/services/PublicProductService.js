import { isOutdated, pricePerKg, todayInFrance } from '../calculators/prices.js';
import { NotFoundError } from '../errors/AppError.js';

/** Slug of a product: lower-case letters and digits separated by hyphens (see the product schemas). */
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

/**
 * Products of the public pages (milestone M5). Only published products are shown (RG-09); the prices are the
 * current ones, with their calculated values (RG-05, RG-06).
 */
export class PublicProductService {
  /** @type {Pick<import('../repositories/PublicProductRepository.js').PublicProductRepository, 'findPublishedBySlug'>} */
  #products;

  /** @type {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct'>} */
  #prices;

  /** @type {() => Date} */
  #now;

  /**
   * @param {object} deps
   * @param {Pick<import('../repositories/PublicProductRepository.js').PublicProductRepository, 'findPublishedBySlug'>} deps.publicProductRepository
   * @param {Pick<import('../repositories/PriceRecordRepository.js').PriceRecordRepository, 'findLatestOfProduct'>} deps.priceRecordRepository
   * @param {() => Date} [deps.now] Current time (tests).
   */
  constructor({ publicProductRepository, priceRecordRepository, now = () => new Date() }) {
    this.#products = publicProductRepository;
    this.#prices = priceRecordRepository;
    this.#now = now;
  }

  /**
   * Page of a published product (US-05): every package size with its current prices, cheapest per kg first.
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
    const records = await this.#prices.findLatestOfProduct(product.id);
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
    }));
    return { ...product, packagings };
  }
}
