import { ConflictError, NotFoundError, ValidationError } from '../errors/AppError.js';
import { slugify } from '../../../shared/slug.js';

/** « 1 product », « 3 products ». */
function products(count) {
  return count === 1 ? '1 product' : `${count} products`;
}

/**
 * Business rules of the brands and product lines (US-16):
 * - the URL-friendly name (slug) is made from the name, and follows it when the name changes;
 * - a brand or a line used by a product cannot be deleted; a brand without products is deleted with its lines.
 */
export class BrandService {
  /** @type {import('../repositories/BrandRepository.js').BrandRepository} */
  #brands;

  /**
   * @param {object} deps
   * @param {import('../repositories/BrandRepository.js').BrandRepository} deps.brandRepository
   */
  constructor({ brandRepository }) {
    this.#brands = brandRepository;
  }

  /** @param {import('../validation/list.js').ListQuery & { q?: string }} query */
  listBrands(query) {
    return this.#brands.listBrands(query);
  }

  /**
   * @param {number} id
   * @throws {NotFoundError}
   */
  async getBrand(id) {
    const brand = await this.#brands.findBrand(id);
    if (!brand) {
      throw new NotFoundError();
    }
    return brand;
  }

  /**
   * @param {{ name: string, websiteUrl?: string | null }} values
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   */
  createBrand(values, options) {
    return this.#brands.createBrand({ ...values, slug: slugify(values.name) }, options);
  }

  /**
   * @param {number} id
   * @param {{ name?: string, websiteUrl?: string | null }} values
   */
  async updateBrand(id, values) {
    await this.getBrand(id);
    return this.#brands.updateBrand(id, values.name ? { ...values, slug: slugify(values.name) } : values);
  }

  /**
   * @param {number} id
   * @throws {ConflictError} The brand is used by products (409 `REFERENCE_IN_USE`).
   */
  async deleteBrand(id) {
    const brand = await this.getBrand(id);
    if (brand.productCount > 0) {
      throw new ConflictError(
        `This brand is used by ${products(brand.productCount)} and cannot be deleted.`,
        'REFERENCE_IN_USE',
      );
    }
    if (!(await this.#brands.deleteBrand(id))) {
      throw new NotFoundError();
    }
  }

  /** @param {import('../validation/list.js').ListQuery & { q?: string, brand?: number }} query */
  listProductLines(query) {
    return this.#brands.listProductLines(query);
  }

  /**
   * @param {{ name: string, brandId: number }} values
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {ValidationError} The brand does not exist.
   */
  async createProductLine(values, options) {
    if (!(await this.#brands.findBrand(values.brandId, options))) {
      throw new ValidationError('Some fields are invalid.', [{ field: 'brandId', message: 'Unknown brand.' }]);
    }
    return this.#brands.createProductLine({ ...values, slug: slugify(values.name) }, options);
  }

  /**
   * @param {number} id
   * @param {{ name: string }} values
   */
  async updateProductLine(id, values) {
    await this.#getProductLine(id);
    return this.#brands.updateProductLine(id, { name: values.name, slug: slugify(values.name) });
  }

  /**
   * @param {number} id
   * @throws {ConflictError} The line is used by products (409 `REFERENCE_IN_USE`).
   */
  async deleteProductLine(id) {
    const line = await this.#getProductLine(id);
    if (line.productCount > 0) {
      throw new ConflictError(
        `This product line is used by ${products(line.productCount)} and cannot be deleted.`,
        'REFERENCE_IN_USE',
      );
    }
    if (!(await this.#brands.deleteProductLine(id))) {
      throw new NotFoundError();
    }
  }

  async #getProductLine(id) {
    const line = await this.#brands.findProductLine(id);
    if (!line) {
      throw new NotFoundError();
    }
    return line;
  }
}
