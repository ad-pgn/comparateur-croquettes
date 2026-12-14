/**
 * Data access for the comparisons saved by the members (US-12, US-13).
 */
export class ComparisonRepository {
  /** @type {import('sequelize').Sequelize} */
  #sequelize;

  /** @type {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} */
  #models;

  /**
   * @param {object} deps
   * @param {import('sequelize').Sequelize} deps.sequelize
   * @param {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} deps.models
   */
  constructor({ sequelize, models }) {
    this.#sequelize = sequelize;
    this.#models = models;
  }

  /**
   * Ids, among those given, of the published products.
   *
   * @param {number[]} ids
   * @returns {Promise<number[]>}
   */
  async publishedAmong(ids) {
    const rows = await this.#models.Product.findAll({
      where: { id: ids, status: 'published' },
      attributes: ['id'],
    });
    return rows.map((row) => row.id);
  }

  /**
   * Saves a comparison with its products, in their order: all or nothing (transaction).
   *
   * @param {number} userAccountId
   * @param {{ name: string, productIds: number[] }} comparison
   * @returns {Promise<{ id: number, name: string, createdAt: Date }>}
   */
  async create(userAccountId, { name, productIds }) {
    const { Comparison, ComparisonProduct } = this.#models;
    return this.#sequelize.transaction(async (transaction) => {
      const comparison = await Comparison.create({ name, userAccountId }, { transaction });
      await ComparisonProduct.bulkCreate(
        productIds.map((productId, index) => ({ comparisonId: comparison.id, productId, displayOrder: index + 1 })),
        { transaction },
      );
      return { id: comparison.id, name: comparison.name, createdAt: comparison.createdAt };
    });
  }
}
