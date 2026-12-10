import { Op } from 'sequelize';
import { findPage } from './pagination.js';
import { escapeLike, isReferencedRowError, translateUniqueError } from './sql.js';
import { ConflictError } from '../errors/AppError.js';

const BRAND_UNIQUE = { uq_brand_name: 'name', uq_brand_slug: 'name' };
const LINE_UNIQUE = { uq_product_line_brand_name: 'name', uq_product_line_brand_slug: 'name' };
const IN_USE = 'This item is used by at least one product and cannot be deleted.';

/**
 * Data access for the brands and their product lines (US-16). Every item comes with the number of products that
 * use it, read in the same query; the subqueries only contain names written in this file.
 */
export class BrandRepository {
  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #Brand;

  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #ProductLine;

  /** @type {import('sequelize').Sequelize} */
  #sequelize;

  /**
   * @param {object} deps
   * @param {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} deps.models
   */
  constructor({ models }) {
    this.#Brand = models.Brand;
    this.#ProductLine = models.ProductLine;
    this.#sequelize = models.Brand.sequelize;
  }

  /** Fields of a brand, with its number of product lines and of products. */
  #brandAttributes() {
    return [
      'id',
      'name',
      'slug',
      'websiteUrl',
      [
        this.#sequelize.literal('(SELECT COUNT(*) FROM product_line AS line WHERE line.brand_id = Brand.brand_id)'),
        'productLineCount',
      ],
      [
        this.#sequelize.literal(
          '(SELECT COUNT(*) FROM product JOIN product_line AS line ON line.product_line_id = product.product_line_id ' +
            'WHERE line.brand_id = Brand.brand_id)',
        ),
        'productCount',
      ],
    ];
  }

  /** Fields of a product line, with its number of products. */
  #lineAttributes() {
    return [
      'id',
      'name',
      'slug',
      'brandId',
      [
        this.#sequelize.literal(
          '(SELECT COUNT(*) FROM product WHERE product.product_line_id = ProductLine.product_line_id)',
        ),
        'productCount',
      ],
    ];
  }

  /**
   * @param {import('../validation/list.js').ListQuery & { q?: string }} query
   */
  listBrands(query) {
    const where = query.q ? { name: { [Op.like]: `%${escapeLike(query.q)}%` } } : undefined;
    return findPage(this.#Brand, query, {
      sortColumns: { name: 'name', id: 'id' },
      where,
      attributes: this.#brandAttributes(),
    });
  }

  /**
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object | null>}
   */
  async findBrand(id, { transaction } = {}) {
    const row = await this.#Brand.findByPk(id, { attributes: this.#brandAttributes(), transaction });
    return row ? row.get({ plain: true }) : null;
  }

  /**
   * @param {{ name: string, slug: string, websiteUrl?: string | null }} values
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {ConflictError} Name already used (409 `ALREADY_EXISTS`).
   */
  async createBrand(values, { transaction } = {}) {
    try {
      const row = await this.#Brand.create(values, { transaction });
      return this.findBrand(row.id, { transaction });
    } catch (error) {
      throw translateUniqueError(error, BRAND_UNIQUE);
    }
  }

  /**
   * @param {number} id
   * @param {object} values
   * @throws {ConflictError} Name already used (409 `ALREADY_EXISTS`).
   */
  async updateBrand(id, values) {
    try {
      await this.#Brand.update(values, { where: { id } });
      return this.findBrand(id);
    } catch (error) {
      throw translateUniqueError(error, BRAND_UNIQUE);
    }
  }

  /**
   * Deletes a brand and its product lines in one transaction: everything or nothing. The foreign keys refuse the
   * deletion of a line used by a product, which cancels the whole transaction.
   *
   * @param {number} id
   * @returns {Promise<boolean>} False if the brand does not exist.
   * @throws {ConflictError} A product uses one of its lines (409 `REFERENCE_IN_USE`).
   */
  async deleteBrand(id) {
    try {
      return await this.#sequelize.transaction(async (transaction) => {
        await this.#ProductLine.destroy({ where: { brandId: id }, transaction });
        return (await this.#Brand.destroy({ where: { id }, transaction })) > 0;
      });
    } catch (error) {
      if (isReferencedRowError(error)) {
        throw new ConflictError(IN_USE, 'REFERENCE_IN_USE');
      }
      throw error;
    }
  }

  /**
   * @param {import('../validation/list.js').ListQuery & { q?: string, brand?: number }} query
   */
  listProductLines(query) {
    const where = {};
    if (query.brand) {
      where.brandId = query.brand;
    }
    if (query.q) {
      where.name = { [Op.like]: `%${escapeLike(query.q)}%` };
    }
    return findPage(this.#ProductLine, query, {
      sortColumns: { name: 'name', id: 'id' },
      where,
      attributes: this.#lineAttributes(),
    });
  }

  /**
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object | null>}
   */
  async findProductLine(id, { transaction } = {}) {
    const row = await this.#ProductLine.findByPk(id, { attributes: this.#lineAttributes(), transaction });
    return row ? row.get({ plain: true }) : null;
  }

  /**
   * @param {{ name: string, slug: string, brandId: number }} values
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @throws {ConflictError} Name already used in this brand (409 `ALREADY_EXISTS`).
   */
  async createProductLine(values, { transaction } = {}) {
    try {
      const row = await this.#ProductLine.create(values, { transaction });
      return this.findProductLine(row.id, { transaction });
    } catch (error) {
      throw translateUniqueError(error, LINE_UNIQUE);
    }
  }

  /**
   * @param {number} id
   * @param {{ name: string, slug: string }} values
   * @throws {ConflictError} Name already used in this brand (409 `ALREADY_EXISTS`).
   */
  async updateProductLine(id, values) {
    try {
      await this.#ProductLine.update(values, { where: { id } });
      return this.findProductLine(id);
    } catch (error) {
      throw translateUniqueError(error, LINE_UNIQUE);
    }
  }

  /**
   * @param {number} id
   * @returns {Promise<boolean>} False if the line does not exist.
   * @throws {ConflictError} The line is used by a product (409 `REFERENCE_IN_USE`).
   */
  async deleteProductLine(id) {
    try {
      return (await this.#ProductLine.destroy({ where: { id } })) > 0;
    } catch (error) {
      if (isReferencedRowError(error)) {
        throw new ConflictError(IN_USE, 'REFERENCE_IN_USE');
      }
      throw error;
    }
  }
}
