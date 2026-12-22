/**
 * Data access for the export of the personal data of a member (US-C5): the account itself, and the names of the
 * items that the criteria of a saved search refer to by id. The favourites, comparisons and searches are read by
 * their own repositories.
 */
export class PersonalDataRepository {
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
   * Account of a member, without its password hash (excluded by the default scope of the model).
   *
   * @param {number} id
   * @returns {Promise<{ email: string, role: string, createdAt: Date, privacyAcceptedAt: Date, lastLoginAt: Date | null } | null>}
   */
  async account(id) {
    const user = await this.#models.UserAccount.findByPk(id, {
      attributes: ['email', 'role', 'createdAt', 'privacyAcceptedAt', 'lastLoginAt'],
    });
    return user ? user.get({ plain: true }) : null;
  }

  /**
   * Names of the items given by id: brands, product lines, life stages, sizes, needs, ingredients and additives
   * (with their EU code). An id that no longer exists has no name.
   *
   * @param {Record<'brand' | 'productLine' | 'lifeStage' | 'bodySize' | 'need' | 'ingredient' | 'additive', number[]>} ids
   * @returns {Promise<Record<string, Map<number, string>>>}
   */
  async namesOf(ids) {
    const { Brand, ProductLine, LifeStage, BodySize, SpecificNeed, Ingredient, Additive } = this.#models;
    const models = {
      brand: Brand,
      productLine: ProductLine,
      lifeStage: LifeStage,
      bodySize: BodySize,
      need: SpecificNeed,
      ingredient: Ingredient,
      additive: Additive,
    };
    const entries = await Promise.all(
      Object.entries(models).map(async ([kind, model]) => {
        const wanted = ids[kind] ?? [];
        if (wanted.length === 0) {
          return [kind, new Map()];
        }
        const attributes = kind === 'additive' ? ['id', 'name', 'euCode'] : ['id', 'name'];
        const rows = await model.findAll({ where: { id: wanted }, attributes });
        return [kind, new Map(rows.map((row) => [row.id, row.euCode ? `${row.name} (${row.euCode})` : row.name]))];
      }),
    );
    return Object.fromEntries(entries);
  }

  /**
   * Analytical constituents: name and unit by code (`protein` → Protéines brutes, %).
   *
   * @returns {Promise<Map<string, { name: string, unit: string }>>}
   */
  async constituents() {
    const rows = await this.#models.Constituent.findAll({ attributes: ['code', 'name', 'unit'] });
    return new Map(rows.map((row) => [row.code, { name: row.name, unit: row.unit }]));
  }
}
