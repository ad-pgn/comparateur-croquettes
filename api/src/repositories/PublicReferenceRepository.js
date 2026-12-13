import { QueryTypes } from 'sequelize';

/** A text taken literally by `LIKE`: `%`, `_` and the backslash are escaped. */
function escapeLike(text) {
  return text.replace(/[\\%_]/g, (character) => `\\${character}`);
}

/** A published product of the product line `line` (alias of the outer query). */
const HAS_PUBLISHED_PRODUCT =
  "EXISTS (SELECT 1 FROM product AS p WHERE p.product_line_id = line.product_line_id AND p.status = 'published')";

/**
 * Choices of the filters of the public site (US-02). Brands and product lines are those of published products only:
 * a filter never offers a choice that gives no result because of a draft.
 */
export class PublicReferenceRepository {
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

  /** Brands having at least one published product, by name. */
  async brands() {
    return this.#sequelize.query(
      `SELECT brand.brand_id AS id, brand.name, brand.slug FROM brand
      WHERE EXISTS (SELECT 1 FROM product_line AS line WHERE line.brand_id = brand.brand_id AND ${HAS_PUBLISHED_PRODUCT})
      ORDER BY brand.name, brand.brand_id`,
      { type: QueryTypes.SELECT },
    );
  }

  /**
   * Product lines having at least one published product, by brand then by name.
   *
   * @param {number[]} [brandIds] Only the product lines of these brands.
   */
  async productLines(brandIds) {
    return this.#sequelize.query(
      `SELECT line.product_line_id AS id, line.name, line.slug, line.brand_id AS brandId FROM product_line AS line
      JOIN brand ON brand.brand_id = line.brand_id
      WHERE ${HAS_PUBLISHED_PRODUCT} ${brandIds ? 'AND line.brand_id IN (:brandIds)' : ''}
      ORDER BY brand.name, line.name, line.product_line_id`,
      { replacements: { brandIds: brandIds ?? [] }, type: QueryTypes.SELECT },
    );
  }

  /** Life stages, in their natural order (Chiot, Adulte, Senior). */
  async lifeStages() {
    return this.#list(this.#models.LifeStage, [['id', 'ASC']]);
  }

  /** Sizes, from the smallest (Très petit … Géant). */
  async bodySizes() {
    return this.#list(this.#models.BodySize, [['id', 'ASC']]);
  }

  /** Specific needs, by name. */
  async specificNeeds() {
    return this.#list(this.#models.SpecificNeed, [
      ['name', 'ASC'],
      ['id', 'ASC'],
    ]);
  }

  /** Analytical constituents, in their display order. */
  async constituents() {
    const rows = await this.#models.Constituent.findAll({
      attributes: ['code', 'name', 'unit', 'displayOrder'],
      order: [['displayOrder', 'ASC']],
    });
    return rows.map((row) => row.get({ plain: true }));
  }

  /**
   * Ingredients of the published products, for the exclusion filter (US-03): those whose name contains the text,
   * the names starting with it first; or those of the ids given.
   *
   * @param {{ q?: string, ids?: number[] }} query
   * @returns {Promise<{ id: number, name: string }[]>} At most 20.
   */
  async ingredients(query) {
    return this.#exclusionChoices(query, {
      table: 'ingredient',
      id: 'ingredient_id',
      linkTable: 'product_ingredient',
      columns: 'item.ingredient_id AS id, item.name',
      searched: ['item.name'],
    });
  }

  /**
   * Additives of the published products, for the exclusion filter (US-03): those whose name or EU code contains the
   * text; or those of the ids given.
   *
   * @param {{ q?: string, ids?: number[] }} query
   * @returns {Promise<{ id: number, name: string, euCode: string | null }[]>} At most 20.
   */
  async additives(query) {
    return this.#exclusionChoices(query, {
      table: 'additive',
      id: 'additive_id',
      linkTable: 'product_additive',
      columns: 'item.additive_id AS id, item.name, item.eu_code AS euCode',
      searched: ['item.name', 'item.eu_code'],
    });
  }

  /**
   * Same query for both lists. The table and column names are fixed by the two methods above, never taken from the
   * request; the values are replacements.
   */
  async #exclusionChoices({ q, ids }, { table, id, linkTable, columns, searched }) {
    const usedByPublishedProduct = `EXISTS (
      SELECT 1 FROM ${linkTable} AS link JOIN product AS p ON p.product_id = link.product_id
      WHERE link.${id} = item.${id} AND p.status = 'published')`;
    const match = ids
      ? `item.${id} IN (:ids)`
      : `(${searched.map((column) => `${column} LIKE :contains`).join(' OR ')}) AND ${usedByPublishedProduct}`;
    // The names starting with the text come first: « pou » gives « Poulet » before « Graisse de poulet ».
    const order = ids ? `item.name, item.${id}` : `${searched[0]} LIKE :startsWith DESC, item.name, item.${id}`;
    return this.#sequelize.query(`SELECT ${columns} FROM ${table} AS item WHERE ${match} ORDER BY ${order} LIMIT 20`, {
      replacements: {
        ids: ids ?? [],
        contains: q ? `%${escapeLike(q)}%` : '',
        startsWith: q ? `${escapeLike(q)}%` : '',
      },
      type: QueryTypes.SELECT,
    });
  }

  async #list(model, order) {
    const rows = await model.findAll({ attributes: ['id', 'name'], order });
    return rows.map((row) => row.get({ plain: true }));
  }
}
