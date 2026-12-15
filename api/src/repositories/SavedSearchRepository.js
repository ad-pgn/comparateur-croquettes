/**
 * Data access for the searches saved by the members (US-C1).
 */
export class SavedSearchRepository {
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
   * Saves a search if the member has fewer than `max` of them. The account row is locked during the transaction:
   * two saves sent at the same time are counted one after the other, so the limit cannot be passed.
   *
   * @param {number} userAccountId
   * @param {{ name: string, criteria: object }} search
   * @param {number} max Most searches a member can keep.
   * @returns {Promise<{ id: number, name: string, criteria: object, createdAt: Date } | null>} `null` when the
   *   member already has `max` searches.
   */
  async createWithin(userAccountId, { name, criteria }, max) {
    const { UserAccount, SavedSearch } = this.#models;
    return this.#sequelize.transaction(async (transaction) => {
      await UserAccount.findByPk(userAccountId, { attributes: ['id'], lock: transaction.LOCK.UPDATE, transaction });
      if ((await SavedSearch.count({ where: { userAccountId }, transaction })) >= max) {
        return null;
      }
      const search = await SavedSearch.create({ name, criteria, userAccountId }, { transaction });
      return { id: search.id, name: search.name, criteria: search.criteria, createdAt: search.createdAt };
    });
  }

  /**
   * Searches of a member, the most recent first.
   *
   * @param {number} userAccountId
   * @returns {Promise<{ id: number, name: string, criteria: object, createdAt: Date }[]>}
   */
  async listOf(userAccountId) {
    const rows = await this.#models.SavedSearch.findAll({
      where: { userAccountId },
      attributes: ['id', 'name', 'criteria', 'createdAt'],
      order: [
        ['createdAt', 'DESC'],
        ['id', 'DESC'],
      ],
    });
    return rows.map((row) => row.get({ plain: true }));
  }

  /**
   * Deletes a search of this member.
   *
   * @param {number} userAccountId
   * @param {number} id
   * @returns {Promise<boolean>} False if the member has no search with this id.
   */
  async remove(userAccountId, id) {
    return (await this.#models.SavedSearch.destroy({ where: { id, userAccountId } })) > 0;
  }
}
