import { isOutdated, outdatedBefore, pricePerKg, todayInFrance } from '../calculators/prices.js';
import { NotFoundError, ValidationError } from '../errors/AppError.js';

/**
 * Business rules of the price records (US-19):
 * - the price per kg is calculated, never typed (RG-05);
 * - the latest record of a package size at a seller is « to update » after 90 days (RG-06);
 * - a new price is a new record: the previous ones are kept.
 */
export class PriceRecordService {
  /** @type {import('../repositories/PriceRecordRepository.js').PriceRecordRepository} */
  #records;

  /** @type {() => string} */
  #today;

  /**
   * @param {object} deps
   * @param {import('../repositories/PriceRecordRepository.js').PriceRecordRepository} deps.priceRecordRepository
   * @param {() => string} [deps.today] Today as `YYYY-MM-DD`; replaced in the tests.
   */
  constructor({ priceRecordRepository, today = () => todayInFrance() }) {
    this.#records = priceRecordRepository;
    this.#today = today;
  }

  /** @param {import('../validation/list.js').ListQuery & { product?: number, outdated?: boolean }} query */
  async list(query) {
    const today = this.#today();
    const { items, meta } = await this.#records.list(query, outdatedBefore(today));
    return { items: items.map((record) => this.#toJson(record, today)), meta };
  }

  /**
   * @param {object} values Validated record.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {ValidationError} Unknown package size or seller.
   */
  async create(values, options) {
    const [packaging, seller] = await Promise.all([
      this.#records.packagingExists(values.packagingId, options),
      this.#records.sellerExists(values.sellerId, options),
    ]);
    const errors = [
      ...(packaging ? [] : [{ field: 'packagingId', message: 'Unknown package size.' }]),
      ...(seller ? [] : [{ field: 'sellerId', message: 'Unknown seller.' }]),
    ];
    if (errors.length > 0) {
      throw new ValidationError('Some fields are invalid.', errors);
    }
    return this.#toJson(await this.#records.create(values, options), this.#today());
  }

  /**
   * @param {number} id
   * @throws {NotFoundError}
   */
  async delete(id) {
    if (!(await this.#records.delete(id))) {
      throw new NotFoundError();
    }
  }

  /** Record as the API returns it, with the calculated values. */
  #toJson(record, today) {
    const { packaging, seller, isLatest, ...fields } = record;
    const { product } = packaging;
    const latest = Boolean(isLatest);
    return {
      ...fields,
      pricePerKg: pricePerKg(record.price, packaging.netWeightG),
      isLatest: latest,
      isOutdated: latest && isOutdated(record.recordedOn, today),
      seller,
      packaging: { id: packaging.id, netWeightG: packaging.netWeightG },
      product: {
        id: product.id,
        name: product.name,
        status: product.status,
        brand: product.productLine.brand,
        productLine: { id: product.productLine.id, name: product.productLine.name },
      },
    };
  }
}
