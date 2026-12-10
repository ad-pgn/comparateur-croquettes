import { NotFoundError, ValidationError } from '../errors/AppError.js';
import { slugify } from '../../../shared/slug.js';

/**
 * Business rules of the complete products of the back office (US-17):
 * - every item the product refers to must exist;
 * - the slug is proposed from the brand and the name when the form does not send one;
 * - a product is created as a draft; its version protects it from concurrent updates (RG-18);
 * - it is published only if it meets the conditions of RG-10, and a published product must keep meeting them.
 */
export class ProductService {
  /** @type {import('../repositories/ProductRepository.js').ProductRepository} */
  #products;

  /**
   * @param {object} deps
   * @param {import('../repositories/ProductRepository.js').ProductRepository} deps.productRepository
   */
  constructor({ productRepository }) {
    this.#products = productRepository;
  }

  /** Choices of the product form (brands and product lines, reference lists). */
  formOptions() {
    return this.#products.formOptions();
  }

  /** @param {import('../validation/list.js').ListQuery & { q?: string, status?: string, brand?: number }} query */
  list(query) {
    return this.#products.list(query);
  }

  /**
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {NotFoundError}
   */
  async get(id, options) {
    const product = await this.#products.findById(id, options);
    if (!product) {
      throw new NotFoundError();
    }
    return product;
  }

  /**
   * @param {object} values Validated product.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {ValidationError} An item it refers to does not exist.
   */
  async create(values, options) {
    return this.#products.create(await this.#prepare(values, options), options);
  }

  /**
   * @param {number} id
   * @param {object} values Validated product, with the `version` read (RG-18).
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {NotFoundError}
   * @throws {import('../errors/AppError.js').ConflictError} Saved by someone else in the meantime.
   */
  async replace(id, values, options) {
    return this.#products.replace(id, await this.#prepare(values, options), options);
  }

  /**
   * Publishes, unpublishes or archives a product (US-21). Publishing checks the conditions of RG-10.
   *
   * @param {number} id
   * @param {'draft' | 'published' | 'archived'} status
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {NotFoundError}
   * @throws {import('../errors/AppError.js').BusinessRuleError} Conditions of publication not met (422).
   */
  changeStatus(id, status, options) {
    return this.#products.changeStatus(id, status, options);
  }

  /**
   * Deletes a product that is not published and not kept by members (otherwise: archive it).
   *
   * @param {number} id
   */
  delete(id) {
    return this.#products.delete(id);
  }

  /** Checks the items the product refers to, then completes the slug. */
  async #prepare(values, options) {
    const missing = await this.#products.findMissingReferences(values, options);
    if (missing.length > 0) {
      throw new ValidationError('Some fields are invalid.', missing);
    }
    if (values.slug) {
      return values;
    }
    const line = await this.#products.findProductLine(values.productLineId, options);
    const slug = slugify(`${line.brand.name} ${values.name}`, 220);
    if (!slug) {
      throw new ValidationError('Some fields are invalid.', [
        { field: 'slug', message: 'Required: the name gives no letter or digit.' },
      ]);
    }
    return { ...values, slug };
  }
}
