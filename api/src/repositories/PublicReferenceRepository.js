import { QueryTypes } from 'sequelize';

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

  async #list(model, order) {
    const rows = await model.findAll({ attributes: ['id', 'name'], order });
    return rows.map((row) => row.get({ plain: true }));
  }
}
