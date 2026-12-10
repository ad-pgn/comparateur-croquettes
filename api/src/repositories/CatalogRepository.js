import { Op } from 'sequelize';

/**
 * Reads of the catalogue import (issue #97): it finds by their name the items that the data files of
 * `database/catalog/` refer to, and opens the transaction of each product. Everything it writes goes through the
 * services of the back office.
 */
export class CatalogRepository {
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
    this.#sequelize = models.Product.sequelize;
  }

  /**
   * Runs `work` in a transaction: committed if it succeeds, rolled back if it throws.
   *
   * @template T
   * @param {(transaction: import('sequelize').Transaction) => Promise<T>} work
   * @returns {Promise<T>}
   */
  inTransaction(work) {
    return this.#sequelize.transaction(work);
  }

  /**
   * Id of the item called `name` (comparison without case or accents, as the unique indexes of MySQL do).
   *
   * @param {'Species' | 'FoodType' | 'LifeStage' | 'BodySize' | 'SpecificNeed' | 'Ingredient' | 'Seller' | 'Brand'} model
   * @param {string} name
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<number | null>}
   */
  async findIdByName(model, name, { transaction } = {}) {
    return this.#findId(this.#models[model], { name }, transaction);
  }

  /**
   * @param {number} brandId
   * @param {string} name
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<number | null>}
   */
  findProductLineId(brandId, name, { transaction } = {}) {
    return this.#findId(this.#models.ProductLine, { brandId, name }, transaction);
  }

  /**
   * @param {string} code Code of the constituent (`protein`, `fat`…).
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<number | null>}
   */
  findConstituentId(code, { transaction } = {}) {
    return this.#findId(this.#models.Constituent, { code }, transaction);
  }

  /**
   * An additive is identified by its EU code when the label gives one (unique), otherwise by its name among the
   * additives without code.
   *
   * @param {{ name: string, euCode: string | null }} additive
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<number | null>}
   */
  findAdditiveId({ name, euCode }, { transaction } = {}) {
    const where = euCode ? { euCode } : { name, euCode: { [Op.is]: null } };
    return this.#findId(this.#models.Additive, where, transaction);
  }

  /**
   * @param {string} slug
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<number | null>}
   */
  findProductId(slug, { transaction } = {}) {
    return this.#findId(this.#models.Product, { slug }, transaction);
  }

  /**
   * Whether a price of this package size was already recorded for this seller on this date.
   *
   * @param {{ packagingId: number, sellerId: number, recordedOn: string }} record
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<boolean>}
   */
  async priceRecordExists({ packagingId, sellerId, recordedOn }, { transaction } = {}) {
    return (await this.#models.PriceRecord.count({ where: { packagingId, sellerId, recordedOn }, transaction })) > 0;
  }

  async #findId(model, where, transaction) {
    const row = await model.findOne({ attributes: ['id'], where, transaction });
    return row ? row.id : null;
  }
}
