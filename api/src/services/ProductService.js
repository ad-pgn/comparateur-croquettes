import { NotFoundError, ValidationError } from '../errors/AppError.js';
import { slugify } from '../../../shared/slug.js';

/**
 * Business rules of the complete products of the back office (US-17):
 * - every item the product refers to must exist;
 * - the slug is proposed from the brand and the name when the form does not send one;
 * - a product is created as a draft; its version protects it from concurrent updates (RG-18).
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
   * @throws {NotFoundError}
   */
  async get(id) {
    const product = await this.#products.findById(id);
    if (!product) {
      throw new NotFoundError();
    }
    return product;
  }

  /**
   * @param {object} values Validated product.
   * @throws {ValidationError} An item it refers to does not exist.
   */
  async create(values) {
    return this.#products.create(await this.#prepare(values));
  }

  /**
   * @param {number} id
   * @param {object} values Validated product, with the `version` read (RG-18).
   * @throws {NotFoundError}
   * @throws {import('../errors/AppError.js').ConflictError} Saved by someone else in the meantime.
   */
  async replace(id, values) {
    return this.#products.replace(id, await this.#prepare(values));
  }

  /** Checks the items the product refers to, then completes the slug. */
  async #prepare(values) {
    const missing = await this.#products.findMissingReferences(values);
    if (missing.length > 0) {
      throw new ValidationError('Some fields are invalid.', missing);
    }
    if (values.slug) {
      return values;
    }
    const line = await this.#products.findProductLine(values.productLineId);
    const slug = slugify(`${line.brand.name} ${values.name}`, 220);
    if (!slug) {
      throw new ValidationError('Some fields are invalid.', [
        { field: 'slug', message: 'Required: the name gives no letter or digit.' },
      ]);
    }
    return { ...values, slug };
  }
}
