import { NotFoundError, ValidationError } from '../errors/AppError.js';

/**
 * Comparisons saved by a member (US-12, US-13). The member is always the one of the session: a comparison of
 * another member is unknown (404), its existence is not revealed.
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

  /**
   * Comparisons of the member, the most recent first (US-13). Each product comes in the order of the comparison; a
   * product archived (or no longer published) since the saving has `withdrawn: true` (RG-11).
   *
   * @param {number} userAccountId
   */
  async list(userAccountId) {
    const comparisons = await this.#comparisons.listOf(userAccountId);
    return comparisons.map(({ id, name, createdAt, items }) => ({
      id,
      name,
      createdAt: createdAt.toISOString(),
      products: items.map(({ product }) => ({
        id: product.id,
        slug: product.slug,
        name: product.name,
        brand: { name: product.productLine.brand.name },
        productLine: { name: product.productLine.name },
        withdrawn: product.status !== 'published',
      })),
    }));
  }

  /**
   * Deletes a comparison of the member (US-13).
   *
   * @param {number} userAccountId
   * @param {number} id
   * @throws {NotFoundError} No comparison of this member has this id.
   */
  async remove(userAccountId, id) {
    if (!(await this.#comparisons.remove(userAccountId, id))) {
      throw new NotFoundError('This comparison does not exist.');
    }
  }
}
