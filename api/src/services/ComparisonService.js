import { ValidationError } from '../errors/AppError.js';

/**
 * Comparisons saved by a member (US-12). The member is always the one of the session.
 */
export class ComparisonService {
  /** @type {import('../repositories/ComparisonRepository.js').ComparisonRepository} */
  #comparisons;

  /**
   * @param {object} deps
   * @param {import('../repositories/ComparisonRepository.js').ComparisonRepository} deps.comparisonRepository
   */
  constructor({ comparisonRepository }) {
    this.#comparisons = comparisonRepository;
  }

  /**
   * Saves a comparison under a name. Only published products can be saved: those of the comparator.
   *
   * @param {number} userAccountId
   * @param {{ name: string, productIds: number[] }} comparison Validated: name of 1 to 100 characters, 2 to 4
   *   different products (RG-13).
   * @throws {ValidationError} A product is unknown or not published.
   */
  async create(userAccountId, comparison) {
    const published = new Set(await this.#comparisons.publishedAmong(comparison.productIds));
    const missing = comparison.productIds.filter((id) => !published.has(id));
    if (missing.length > 0) {
      throw new ValidationError('Some fields are invalid.', [
        { field: 'productIds', message: `Not published or unknown: ${missing.join(', ')}.` },
      ]);
    }
    const saved = await this.#comparisons.create(userAccountId, comparison);
    return {
      id: saved.id,
      name: saved.name,
      productIds: comparison.productIds,
      createdAt: saved.createdAt.toISOString(),
    };
  }
}
