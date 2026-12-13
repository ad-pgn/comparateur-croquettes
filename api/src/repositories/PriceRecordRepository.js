import { Op } from 'sequelize';
import { BusinessRuleError } from '../errors/AppError.js';
import { findPage } from './pagination.js';

/**
 * Latest record of the same package size and seller: the one that gives the current price. The subquery only
 * contains names written in this file.
 */
const LATEST_RECORD_ID =
  '(SELECT latest.price_record_id FROM price_record AS latest ' +
  'WHERE latest.packaging_id = PriceRecord.packaging_id AND latest.seller_id = PriceRecord.seller_id ' +
  'ORDER BY latest.recorded_on DESC, latest.price_record_id DESC LIMIT 1)';

/**
 * Data access for the price records (US-19). A record is never changed: a new price is a new record, so the history
 * is kept.
 */
export class PriceRecordRepository {
  /** @type {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} */
  #models;

  /** @type {import('sequelize').Sequelize} */
  #sequelize;

  /**
   * @param {object} deps
   * @param {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} deps.models
   */
  constructor({ models }) {
    this.#models = models;
    this.#sequelize = models.PriceRecord.sequelize;
  }

  /** Columns read, plus `isLatest`: the record gives the current price of its package size at this seller. */
  #attributes() {
    return [
      'id',
      'price',
      'priceType',
      'recordedOn',
      'url',
      [this.#sequelize.literal(`(PriceRecord.price_record_id = ${LATEST_RECORD_ID})`), 'isLatest'],
    ];
  }

  /** Package size, product, brand and seller of each record. */
  #include() {
    const { Packaging, Product, ProductLine, Brand, Seller } = this.#models;
    return [
      { model: Seller, as: 'seller', attributes: ['id', 'name'] },
      {
        model: Packaging,
        as: 'packaging',
        attributes: ['id', 'netWeightG'],
        include: [
          {
            model: Product,
            as: 'product',
            attributes: ['id', 'name', 'status'],
            include: [
              {
                model: ProductLine,
                as: 'productLine',
                attributes: ['id', 'name'],
                include: [{ model: Brand, as: 'brand', attributes: ['id', 'name'] }],
              },
            ],
          },
        ],
      },
    ];
  }

  /**
   * One page of price records: those of a product, or the latest records older than `outdatedBefore` (RG-06),
   * archived products excepted.
   *
   * @param {import('../validation/list.js').ListQuery & { product?: number, outdated?: boolean }} query
   * @param {string} outdatedBefore `YYYY-MM-DD`: a record dated before is to be updated.
   */
  async list(query, outdatedBefore) {
    const where = {};
    const conditions = [];
    if (query.product) {
      where['$packaging.product_id$'] = query.product;
    }
    if (query.outdated) {
      where.recordedOn = { [Op.lt]: outdatedBefore };
      where['$packaging.product.status$'] = { [Op.ne]: 'archived' };
      conditions.push(this.#sequelize.literal(`PriceRecord.price_record_id = ${LATEST_RECORD_ID}`));
    }
    return findPage(this.#models.PriceRecord, query, {
      sortColumns: { recordedOn: 'recordedOn', id: 'id' },
      where: conditions.length > 0 ? { ...where, [Op.and]: conditions } : where,
      attributes: this.#attributes(),
      include: this.#include(),
    });
  }

  /**
   * Current prices of a product (product page, US-05): the latest record of each package size at each seller.
   *
   * @param {number} productId
   * @returns {Promise<object[]>} Records with their `packagingId`, `netWeightG` and seller.
   */
  async findLatestOfProduct(productId) {
    return this.findLatestOfProducts([productId]);
  }

  /**
   * Current prices of several products (product page US-05, results US-01): the latest record of each package size
   * at each seller.
   *
   * @param {number[]} productIds
   * @returns {Promise<object[]>} Records with their `productId`, `packagingId`, `netWeightG` and seller.
   */
  async findLatestOfProducts(productIds) {
    if (productIds.length === 0) {
      return [];
    }
    const { PriceRecord, Packaging, Seller } = this.#models;
    const rows = await PriceRecord.findAll({
      attributes: ['id', 'price', 'priceType', 'recordedOn', 'url'],
      where: {
        '$packaging.product_id$': { [Op.in]: productIds },
        [Op.and]: [this.#sequelize.literal(`PriceRecord.price_record_id = ${LATEST_RECORD_ID}`)],
      },
      include: [
        { model: Seller, as: 'seller', attributes: ['name', 'websiteUrl'] },
        { model: Packaging, as: 'packaging', attributes: ['id', 'productId', 'netWeightG'] },
      ],
    });
    return rows.map((row) => {
      const { packaging, ...record } = row.get({ plain: true });
      return { ...record, productId: packaging.productId, packagingId: packaging.id, netWeightG: packaging.netWeightG };
    });
  }

  /**
   * Every price record of a product (price history, US-C3), oldest first: a record is never changed, so the list
   * shows how the prices went.
   *
   * @param {number} productId
   * @returns {Promise<object[]>} Records with their `packagingId` and seller.
   */
  async findAllOfProduct(productId) {
    const { PriceRecord, Packaging, Seller } = this.#models;
    const rows = await PriceRecord.findAll({
      attributes: ['id', 'price', 'priceType', 'recordedOn'],
      include: [
        { model: Seller, as: 'seller', attributes: ['id', 'name'] },
        { model: Packaging, as: 'packaging', attributes: ['id'], where: { productId } },
      ],
      order: [
        ['recordedOn', 'ASC'],
        ['id', 'ASC'],
      ],
    });
    return rows.map((row) => {
      const { packaging, ...record } = row.get({ plain: true });
      return { ...record, packagingId: packaging.id };
    });
  }

  /**
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object | null>}
   */
  async findById(id, { transaction } = {}) {
    const row = await this.#models.PriceRecord.findByPk(id, {
      attributes: this.#attributes(),
      include: this.#include(),
      transaction,
    });
    return row ? row.get({ plain: true }) : null;
  }

  /**
   * @param {number} packagingId
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<boolean>}
   */
  async packagingExists(packagingId, { transaction } = {}) {
    return (await this.#models.Packaging.count({ where: { id: packagingId }, transaction })) > 0;
  }

  /**
   * @param {number} sellerId
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<boolean>}
   */
  async sellerExists(sellerId, { transaction } = {}) {
    return (await this.#models.Seller.count({ where: { id: sellerId }, transaction })) > 0;
  }

  /**
   * @param {object} values Validated record.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object>} The record, with its package size, product and seller.
   */
  async create(values, { transaction } = {}) {
    const row = await this.#models.PriceRecord.create(values, { transaction });
    return this.findById(row.id, { transaction });
  }

  /**
   * Deletes a record typed by mistake. The last record of a published product cannot be deleted: the product would
   * no longer meet the conditions of publication (RG-10). The product row is locked meanwhile, like for a status
   * change.
   *
   * @param {number} id
   * @returns {Promise<boolean>} False if the record does not exist.
   * @throws {BusinessRuleError} Last price record of a published product (422).
   */
  async delete(id) {
    const { PriceRecord, Packaging, Product } = this.#models;
    return this.#sequelize.transaction(async (transaction) => {
      const record = await PriceRecord.findByPk(id, {
        include: [{ model: Packaging, as: 'packaging', attributes: ['productId'] }],
        transaction,
      });
      if (!record) {
        return false;
      }
      const productId = record.packaging.productId;
      const product = await Product.findByPk(productId, { attributes: ['status'], transaction, lock: true });
      await record.destroy({ transaction });
      if (product.status === 'published') {
        const remaining = await PriceRecord.count({
          include: [{ model: Packaging, as: 'packaging', attributes: [], where: { productId } }],
          transaction,
        });
        if (remaining === 0) {
          throw new BusinessRuleError(
            'This product is published: its last price record cannot be deleted (RG-10).',
            'PUBLICATION_REQUIREMENTS_NOT_MET',
            [{ field: 'priceRecords', message: 'At least one price record is required.' }],
          );
        }
      }
      return true;
    });
  }
}
