/**
 * @typedef {object} ConstituentRecord
 * @property {number} id
 * @property {string} code Stable code used in URLs and filters, e.g. `protein`.
 * @property {string} name
 * @property {string} unit
 * @property {boolean} isMandatory
 * @property {number} displayOrder
 */

/**
 * Data access for analytical constituents (MySQL, through Sequelize).
 */
export class ConstituentRepository {
  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #Constituent;

  /**
   * @param {object} deps
   * @param {{ Constituent: import('sequelize').ModelStatic<import('sequelize').Model> }} deps.models
   */
  constructor({ models }) {
    this.#Constituent = models.Constituent;
  }

  /**
   * Every constituent, in display order.
   *
   * @returns {Promise<ConstituentRecord[]>}
   */
  async findAll() {
    const rows = await this.#Constituent.findAll({ order: [['displayOrder', 'ASC']] });
    return rows.map((row) => row.get({ plain: true }));
  }
}
