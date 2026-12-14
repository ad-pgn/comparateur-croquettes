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

  /**
   * Comparisons of a member, the most recent first, each with its products in their order, with their name, brand
   * and status: a product archived since the saving is still listed (RG-11).
   *
   * @param {number} userAccountId
   * @returns {Promise<object[]>}
   */
  async listOf(userAccountId) {
    const { Comparison, ComparisonProduct, Product, ProductLine, Brand } = this.#models;
    const rows = await Comparison.findAll({
      where: { userAccountId },
      attributes: ['id', 'name', 'createdAt'],
      include: [
        {
          model: ComparisonProduct,
          as: 'items',
          attributes: ['displayOrder'],
          include: [
            {
              model: Product,
              as: 'product',
              attributes: ['id', 'slug', 'name', 'status'],
              include: [
                {
                  model: ProductLine,
                  as: 'productLine',
                  attributes: ['name'],
                  include: [{ model: Brand, as: 'brand', attributes: ['name'] }],
                },
              ],
            },
          ],
        },
      ],
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
        [{ model: ComparisonProduct, as: 'items' }, 'displayOrder', 'ASC'],
      ],
    });
    return rows.map((row) => row.get({ plain: true }));
  }

  /**
   * Deletes a comparison of this member, with its products (`ON DELETE CASCADE`).
   *
   * @param {number} userAccountId
   * @param {number} id
   * @returns {Promise<boolean>} False if the member has no comparison with this id.
   */
  async remove(userAccountId, id) {
    return (await this.#models.Comparison.destroy({ where: { id, userAccountId } })) > 0;
  }
}
