import { ConflictError, NotFoundError } from '../errors/AppError.js';

/**
 * Constituents used by the rules of the application: the four that every label must declare
 * (Regulation (EC) No 767/2009), on which the publication rule relies (RG-10), and moisture, used to compute the
 * values on dry matter (RG-07). They cannot be deleted, and the mandatory flag of the first four cannot change.
 */
export const PROTECTED_CONSTITUENTS = /** @type {const} */ (['protein', 'fat', 'fibre', 'ash', 'moisture']);

/**
 * Business rules of the reference lists (US-18): an item used by a product cannot be deleted, and the constituents
 * the application relies on are protected.
 */
export class ReferenceService {
  /** @type {import('../repositories/ReferenceRepository.js').ReferenceRepository} */
  #references;

  /**
   * @param {object} deps
   * @param {import('../repositories/ReferenceRepository.js').ReferenceRepository} deps.referenceRepository
   */
  constructor({ referenceRepository }) {
    this.#references = referenceRepository;
  }

  /**
   * @param {string} reference
   * @param {import('../validation/list.js').ListQuery & { q?: string }} query
   */
  list(reference, query) {
    return this.#references.list(reference, query);
  }

  /**
   * @param {string} reference
   * @param {object} values
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   */
  create(reference, values, options) {
    return this.#references.create(reference, values, options);
  }

  /**
   * @param {string} reference
   * @param {number} id
   * @param {object} values Fields to change.
   * @throws {NotFoundError}
   * @throws {ConflictError} Protected constituent whose mandatory flag would change (409 `REFERENCE_PROTECTED`).
   */
  async update(reference, id, values) {
    const item = await this.#findOrFail(reference, id);
    if (
      reference === 'constituents' &&
      PROTECTED_CONSTITUENTS.includes(item.code) &&
      values.isMandatory !== undefined &&
      values.isMandatory !== item.isMandatory
    ) {
      throw new ConflictError(
        'The mandatory flag of this constituent is used by the application rules and cannot be changed.',
        'REFERENCE_PROTECTED',
        [{ field: 'isMandatory', message: 'Cannot be changed for this constituent.' }],
      );
    }
    return this.#references.update(reference, id, values);
  }

  /**
   * @param {string} reference
   * @param {number} id
   * @throws {NotFoundError}
   * @throws {ConflictError} Item used by products (`REFERENCE_IN_USE`) or protected constituent
   *   (`REFERENCE_PROTECTED`).
   */
  async delete(reference, id) {
    const item = await this.#findOrFail(reference, id);
    if (reference === 'constituents' && PROTECTED_CONSTITUENTS.includes(item.code)) {
      throw new ConflictError(
        'This constituent is used by the application rules and cannot be deleted.',
        'REFERENCE_PROTECTED',
      );
    }
    const usage = this.#references.usage(reference);
    const count = item[usage.field];
    if (count > 0) {
      const users = `${count} ${count === 1 ? usage.singular : usage.plural}`;
      throw new ConflictError(`This item is used by ${users} and cannot be deleted.`, 'REFERENCE_IN_USE');
    }
    // The foreign keys still refuse the deletion if a product started using the item in the meantime.
    if (!(await this.#references.delete(reference, id))) {
      throw new NotFoundError();
    }
  }

  async #findOrFail(reference, id) {
    const item = await this.#references.findById(reference, id);
    if (!item) {
      throw new NotFoundError();
    }
    return item;
  }
}
