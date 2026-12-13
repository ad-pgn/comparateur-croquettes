import { Op, QueryTypes } from 'sequelize';
import { pageMeta } from './pagination.js';

/**
 * Lowest current price per kg of each product (RG-05): the latest record of each package size at each seller, the
 * price per kg rounded to the cent as everywhere else. Products without any price have no row.
 */
const BEST_PRICE_PER_KG = `
  current_price AS (
    SELECT pk.product_id, ROUND(pr.price * 1000 / pk.net_weight_g, 2) AS price_per_kg,
      ROW_NUMBER() OVER (
        PARTITION BY pr.packaging_id, pr.seller_id ORDER BY pr.recorded_on DESC, pr.price_record_id DESC
      ) AS rank_in_history
    FROM price_record AS pr
    JOIN packaging AS pk ON pk.packaging_id = pr.packaging_id
  ),
  best_price AS (
    SELECT product_id, MIN(price_per_kg) AS price_per_kg FROM current_price WHERE rank_in_history = 1
    GROUP BY product_id
  )`;

/**
 * `ORDER BY` of each sort of the search (US-04). Only these texts reach the SQL query: the sort chosen by the
 * request is a key of this object (allow list). Products without a value come last, whatever the direction; then
 * the name and the id keep the same order from one page to the next.
 */
const SEARCH_ORDER = {
  name: (direction) => `p.name ${direction}, p.product_id ASC`,
  pricePerKg: (direction) =>
    `best_price.price_per_kg IS NULL, best_price.price_per_kg ${direction}, p.name ASC, p.product_id ASC`,
  protein: (direction) => `protein.amount IS NULL, protein.amount ${direction}, p.name ASC, p.product_id ASC`,
};

/**
 * @typedef {object} SearchFilters Filters of the search (US-02), already validated.
 * @property {number[]} [brand] Any of these brands.
 * @property {number[]} [productLine] Any of these product lines.
 * @property {number[]} [lifeStage] Suited to any of these life stages.
 * @property {number[]} [bodySize] Suited to any of these sizes.
 * @property {number[]} [need] Meets all of these specific needs.
 * @property {boolean} [grainFree] Grain-free claim.
 * @property {{ code: string, min: number | null, max: number | null }[]} [range] Values of constituents.
 * @property {number[]} [excludeIngredients] Containing none of these ingredients (normalised list, RG-14).
 * @property {number[]} [excludeAdditives] Containing none of these additives.
 * @property {string[]} [excludeFunctionalGroups] Containing no additive of these functional groups.
 * @property {number} [maxPricePerKg] Lowest current price per kg at most this value (a product without price is left
 *   out).
 */

/** Link tables of the filters « any of »: the table and its column, never taken from the request. */
const ANY_OF = {
  lifeStage: ['product_life_stage', 'life_stage_id'],
  bodySize: ['product_body_size', 'body_size_id'],
};

/**
 * Conditions of the `WHERE` clause and their values. Every value is a replacement: no text of the request is written
 * in the SQL query.
 *
 * @param {string[]} words
 * @param {SearchFilters} filters
 */
function searchConditions(words, filters) {
  const conditions = ["p.status = 'published'"];
  const replacements = {};
  words.forEach((word, index) => {
    conditions.push(`(p.name LIKE :word${index} OR line.name LIKE :word${index} OR brand.name LIKE :word${index})`);
    replacements[`word${index}`] = likePattern(word);
  });
  if (filters.brand) {
    conditions.push('brand.brand_id IN (:brand)');
    replacements.brand = filters.brand;
  }
  if (filters.productLine) {
    conditions.push('line.product_line_id IN (:productLine)');
    replacements.productLine = filters.productLine;
  }
  for (const [filter, [table, column]] of Object.entries(ANY_OF)) {
    if (filters[filter]) {
      conditions.push(
        `EXISTS (SELECT 1 FROM ${table} AS link WHERE link.product_id = p.product_id AND link.${column} IN (:${filter}))`,
      );
      replacements[filter] = filters[filter];
    }
  }
  if (filters.need) {
    // All of the needs: the product has as many of them as were asked.
    conditions.push(
      '(SELECT COUNT(*) FROM product_specific_need AS link WHERE link.product_id = p.product_id ' +
        'AND link.specific_need_id IN (:need)) = :needCount',
    );
    replacements.need = filters.need;
    replacements.needCount = filters.need.length;
  }
  if (filters.grainFree) {
    conditions.push('p.grain_free = TRUE');
  }
  (filters.range ?? []).forEach(({ code, min, max }, index) => {
    const bounds = [];
    if (min !== null) {
      bounds.push(`value.amount >= :rangeMin${index}`);
      replacements[`rangeMin${index}`] = min;
    }
    if (max !== null) {
      bounds.push(`value.amount <= :rangeMax${index}`);
      replacements[`rangeMax${index}`] = max;
    }
    conditions.push(
      'EXISTS (SELECT 1 FROM product_constituent AS value ' +
        'JOIN constituent ON constituent.constituent_id = value.constituent_id ' +
        `WHERE value.product_id = p.product_id AND constituent.code = :rangeCode${index} AND ${bounds.join(' AND ')})`,
    );
    replacements[`rangeCode${index}`] = code;
  });
  // Exclusions (US-03): on the normalised lists of the product, not on the text of the label (RG-14).
  if (filters.excludeIngredients) {
    conditions.push(
      'NOT EXISTS (SELECT 1 FROM product_ingredient AS link WHERE link.product_id = p.product_id ' +
        'AND link.ingredient_id IN (:excludeIngredients))',
    );
    replacements.excludeIngredients = filters.excludeIngredients;
  }
  if (filters.excludeAdditives) {
    conditions.push(
      'NOT EXISTS (SELECT 1 FROM product_additive AS link WHERE link.product_id = p.product_id ' +
        'AND link.additive_id IN (:excludeAdditives))',
    );
    replacements.excludeAdditives = filters.excludeAdditives;
  }
  if (filters.excludeFunctionalGroups) {
    conditions.push(
      'NOT EXISTS (SELECT 1 FROM product_additive AS link JOIN additive ON additive.additive_id = link.additive_id ' +
        'WHERE link.product_id = p.product_id AND additive.functional_group IN (:excludeFunctionalGroups))',
    );
    replacements.excludeFunctionalGroups = filters.excludeFunctionalGroups;
  }
  if (filters.maxPricePerKg !== undefined) {
    conditions.push('best_price.price_per_kg <= :maxPricePerKg');
    replacements.maxPricePerKg = filters.maxPricePerKg;
  }
  return { conditions, replacements };
}

/** A word of the search, with `%`, `_` and `\` taken literally by `LIKE`. */
function likePattern(word) {
  return `%${word.replace(/[\\%_]/g, (character) => `\\${character}`)}%`;
}

/**
 * Data access for the public pages (milestone M5): only published products are read, whatever the request.
 * Draft and archived products never leave the back office.
 */
export class PublicProductRepository {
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
   * One page of the published products matching the search (US-01) and the filters (US-02), in the order asked
   * (US-04). Every word must be found in the name of the product, of its product line or of its brand; the collation
   * of the database ignores case and accents (« ROYAL canin » finds « Royal Canin »). Every filter given must be met.
   *
   * @param {object} query
   * @param {string[]} query.words Words of the search; none for every published product.
   * @param {SearchFilters} [query.filters]
   * @param {string} query.sort `name`, `pricePerKg` or `protein`, with a leading `-` for the descending order.
   * @param {number} query.page
   * @param {number} query.pageSize
   * @returns {Promise<{ ids: number[], meta: import('./pagination.js').PageMeta }>} Ids of the page, in order.
   */
  async searchPublished({ words, filters = {}, sort, page, pageSize }) {
    const descending = sort.startsWith('-');
    const order = SEARCH_ORDER[descending ? sort.slice(1) : sort];
    if (!order) {
      throw new Error(`Unknown sort "${sort}".`);
    }

    const { conditions, replacements } = searchConditions(words, filters);
    const from = `
      FROM product AS p
      JOIN product_line AS line ON line.product_line_id = p.product_line_id
      JOIN brand ON brand.brand_id = line.brand_id
      LEFT JOIN best_price ON best_price.product_id = p.product_id`;
    const where = `WHERE ${conditions.join(' AND ')}`;

    const [{ total }] = await this.#sequelize.query(
      `WITH ${BEST_PRICE_PER_KG} SELECT COUNT(*) AS total ${from} ${where}`,
      { replacements, type: QueryTypes.SELECT },
    );
    const rows = await this.#sequelize.query(
      `WITH ${BEST_PRICE_PER_KG}
      SELECT p.product_id AS id ${from}
      LEFT JOIN product_constituent AS protein ON protein.product_id = p.product_id
        AND protein.constituent_id = (SELECT constituent_id FROM constituent WHERE code = 'protein')
      ${where}
      ORDER BY ${order(descending ? 'DESC' : 'ASC')}
      LIMIT :limit OFFSET :offset`,
      { replacements: { ...replacements, limit: pageSize, offset: (page - 1) * pageSize }, type: QueryTypes.SELECT },
    );
    return { ids: rows.map((row) => row.id), meta: pageMeta({ page, pageSize }, Number(total)) };
  }

  /**
   * What a result card shows (screen E2): names, targets and grain-free claim of published products.
   *
   * @param {number[]} ids
   * @returns {Promise<object[]>} In the order of `ids`.
   */
  async findCards(ids) {
    if (ids.length === 0) {
      return [];
    }
    const { Product, ProductLine, Brand, LifeStage, BodySize } = this.#models;
    const names = () => ({ attributes: ['id', 'name'], through: { attributes: [] } });
    const rows = await Product.findAll({
      where: { id: { [Op.in]: ids }, status: 'published' },
      attributes: ['id', 'slug', 'name', 'grainFree'],
      include: [
        {
          model: ProductLine,
          as: 'productLine',
          attributes: ['name', 'slug'],
          include: [{ model: Brand, as: 'brand', attributes: ['name', 'slug'] }],
        },
        { model: LifeStage, as: 'lifeStages', ...names() },
        { model: BodySize, as: 'bodySizes', ...names() },
      ],
    });
    const byId = new Map(
      rows.map((row) => {
        const { productLine, lifeStages, bodySizes, ...fields } = row.get({ plain: true });
        const sorted = (items) => [...items].sort((a, b) => a.id - b.id).map((item) => item.name);
        return [
          fields.id,
          {
            ...fields,
            brand: productLine.brand,
            productLine: { name: productLine.name, slug: productLine.slug },
            lifeStages: sorted(lifeStages),
            bodySizes: sorted(bodySizes),
          },
        ];
      }),
    );
    return ids.filter((id) => byId.has(id)).map((id) => byId.get(id));
  }

  /**
   * Published product with everything its page shows (US-05), except the prices.
   *
   * @param {string} slug
   * @returns {Promise<object | null>} `null` if no published product has this slug.
   */
  async findPublishedBySlug(slug) {
    const [product] = await this.#findPublishedDetails({ slug });
    return product ?? null;
  }

  /**
   * Published products with everything their page shows, except the prices: the products of a comparison (US-07).
   *
   * @param {number[]} ids
   * @returns {Promise<object[]>} Only the published ones, in the order of `ids`.
   */
  async findPublishedByIds(ids) {
    if (ids.length === 0) {
      return [];
    }
    const products = await this.#findPublishedDetails({ id: { [Op.in]: ids } });
    const byId = new Map(products.map((product) => [product.id, product]));
    return ids.filter((id) => byId.has(id)).map((id) => byId.get(id));
  }

  /**
   * Published products matching `where`, each with its targets, composition, constituents, additives, package sizes
   * and sources. The parts of all the products are read with one query each.
   *
   * @param {object} where Condition on the product (slug or ids).
   */
  async #findPublishedDetails(where) {
    const { Product, ProductLine, Brand, Species, FoodType, LifeStage, BodySize, SpecificNeed } = this.#models;
    const { ProductIngredient, Ingredient, ProductConstituent, Constituent, ProductAdditive, Additive } = this.#models;
    const { Packaging, DataSource } = this.#models;
    // A new object for each include: Sequelize writes into the `through` options it receives.
    const names = () => ({ attributes: ['id', 'name'], through: { attributes: [] } });

    const products = await Product.findAll({
      where: { ...where, status: 'published' },
      attributes: ['id', 'slug', 'name', 'labelComposition', 'grainFree', 'verificationStatus', 'updatedAt'],
      include: [
        {
          model: ProductLine,
          as: 'productLine',
          attributes: ['name', 'slug'],
          include: [{ model: Brand, as: 'brand', attributes: ['name', 'slug', 'websiteUrl'] }],
        },
        { model: Species, as: 'species', attributes: ['name'] },
        { model: FoodType, as: 'foodType', attributes: ['name'] },
        { model: LifeStage, as: 'lifeStages', ...names() },
        { model: BodySize, as: 'bodySizes', ...names() },
        { model: SpecificNeed, as: 'specificNeeds', ...names() },
      ],
    });
    if (products.length === 0) {
      return [];
    }

    const byProducts = { where: { productId: { [Op.in]: products.map((product) => product.id) } } };
    const [ingredients, constituents, additives, packagings, sources] = await Promise.all([
      ProductIngredient.findAll({
        ...byProducts,
        attributes: ['productId', 'percentage', 'labelWording'],
        include: [{ model: Ingredient, as: 'ingredient', attributes: ['name'] }],
        order: [['labelOrder', 'ASC']],
      }),
      ProductConstituent.findAll({
        ...byProducts,
        attributes: ['productId', 'amount'],
        include: [{ model: Constituent, as: 'constituent', attributes: ['code', 'name', 'unit', 'displayOrder'] }],
        order: [[{ model: Constituent, as: 'constituent' }, 'displayOrder', 'ASC']],
      }),
      ProductAdditive.findAll({
        ...byProducts,
        attributes: ['productId', 'quantity', 'unit'],
        include: [
          { model: Additive, as: 'additive', attributes: ['id', 'name', 'euCode', 'category', 'functionalGroup'] },
        ],
        order: [[{ model: Additive, as: 'additive' }, 'id', 'ASC']],
      }),
      Packaging.findAll({
        ...byProducts,
        attributes: ['id', 'productId', 'netWeightG', 'ean'],
        order: [
          ['netWeightG', 'ASC'],
          ['id', 'ASC'],
        ],
      }),
      DataSource.findAll({
        ...byProducts,
        attributes: ['productId', 'sourceType', 'url', 'consultedOn', 'externalId'],
        order: [['id', 'ASC']],
      }),
    ]);

    const plain = (row) => row.get({ plain: true });
    // Rows of one product, without the `productId` used to group them.
    const of = (rows, id) =>
      rows
        .map(plain)
        .filter((row) => row.productId === id)
        .map(({ productId: _productId, ...row }) => row);
    const byId = (items) => [...items].sort((a, b) => a.id - b.id).map((item) => item.name);

    return products.map((product) => {
      const { productLine, species, foodType, lifeStages, bodySizes, specificNeeds, updatedAt, ...fields } =
        plain(product);
      return {
        ...fields,
        updatedAt: updatedAt.toISOString(),
        brand: productLine.brand,
        productLine: { name: productLine.name, slug: productLine.slug },
        species: species.name,
        foodType: foodType.name,
        // Natural order of the reference lists (Chiot, Adulte, Senior; Très petit … Géant).
        lifeStages: byId(lifeStages),
        bodySizes: byId(bodySizes),
        specificNeeds: specificNeeds.map((need) => need.name).sort((a, b) => a.localeCompare(b, 'fr')),
        // In the order of the label; the wording of the label is shown, the name is used by the filters.
        ingredients: of(ingredients, product.id).map(({ percentage, labelWording, ingredient }) => ({
          name: ingredient.name,
          percentage,
          labelWording,
        })),
        constituents: of(constituents, product.id).map(({ amount, constituent }) => ({
          code: constituent.code,
          name: constituent.name,
          unit: constituent.unit,
          displayOrder: constituent.displayOrder,
          amount,
        })),
        additives: of(additives, product.id).map(({ quantity, unit, additive }) => ({
          name: additive.name,
          euCode: additive.euCode,
          category: additive.category,
          functionalGroup: additive.functionalGroup,
          quantity,
          unit,
        })),
        packagings: of(packagings, product.id),
        sources: of(sources, product.id),
      };
    });
  }
}
