/**
 * Data access for the favourites of the members (US-11). The primary key (member, product) makes a product appear
 * only once in the favourites of a member (RG-16), even with two requests at the same time.
 */
export class FavoriteRepository {
  /** @type {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} */
  #models;

  /**
   * @param {object} deps
   * @param {Record<string, import('sequelize').ModelStatic<import('sequelize').Model>>} deps.models
   */
  constructor({ models }) {
    this.#models = models;
  }

  /**
   * Favourites of a member, the most recently added first, with the name and status of each product: a product
   * archived since then is still listed (RG-11).
   *
   * @param {number} userAccountId
   * @returns {Promise<{ productId: number, addedAt: Date, product: object }[]>}
   */
  async listOf(userAccountId) {
    const { Favorite, Product, ProductLine, Brand } = this.#models;
    const rows = await Favorite.findAll({
      where: { userAccountId },
      attributes: ['productId', 'addedAt'],
      include: [
        {
          model: Product,
          as: 'product',
          attributes: ['id', 'slug', 'name', 'status'],
          include: [
            {
              model: ProductLine,
              as: 'productLine',
              attributes: ['name', 'slug'],
              include: [{ model: Brand, as: 'brand', attributes: ['name', 'slug'] }],
            },
          ],
        },
      ],
      order: [
        ['addedAt', 'DESC'],
        ['productId', 'DESC'],
      ],
    });
    return rows.map((row) => row.get({ plain: true }));
  }

  /**
   * Is this product published? Only a published product can be added (RG-09).
   *
   * @param {number} productId
   */
  async isPublished(productId) {
    return (await this.#models.Product.count({ where: { id: productId, status: 'published' } })) > 0;
  }

  /**
   * Adds a favourite; nothing happens if the product is already there (RG-16).
   *
   * @param {number} userAccountId
   * @param {number} productId
   */
  async add(userAccountId, productId) {
    await this.#models.Favorite.bulkCreate([{ userAccountId, productId }], { ignoreDuplicates: true });
  }

  /**
   * Removes a favourite; nothing happens if the product is not there.
   *
   * @param {number} userAccountId
   * @param {number} productId
   */
  async remove(userAccountId, productId) {
    await this.#models.Favorite.destroy({ where: { userAccountId, productId } });
  }
}
