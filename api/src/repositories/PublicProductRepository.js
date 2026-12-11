/**
 * Data access for the public pages (milestone M5): only published products are read, whatever the request.
 * Draft and archived products never leave the back office.
 */
export class PublicProductRepository {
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
   * Published product with everything its page shows (US-05), except the prices.
   *
   * @param {string} slug
   * @returns {Promise<object | null>} `null` if no published product has this slug.
   */
  async findPublishedBySlug(slug) {
    const { Product, ProductLine, Brand, Species, FoodType, LifeStage, BodySize, SpecificNeed } = this.#models;
    const { ProductIngredient, Ingredient, ProductConstituent, Constituent, ProductAdditive, Additive } = this.#models;
    const { Packaging, DataSource } = this.#models;
    // A new object for each include: Sequelize writes into the `through` options it receives.
    const names = () => ({ attributes: ['id', 'name'], through: { attributes: [] } });

    const product = await Product.findOne({
      where: { slug, status: 'published' },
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
    if (!product) {
      return null;
    }

    const byProduct = { where: { productId: product.id } };
    const [ingredients, constituents, additives, packagings, sources] = await Promise.all([
      ProductIngredient.findAll({
        ...byProduct,
        attributes: ['percentage', 'labelWording'],
        include: [{ model: Ingredient, as: 'ingredient', attributes: ['name'] }],
        order: [['labelOrder', 'ASC']],
      }),
      ProductConstituent.findAll({
        ...byProduct,
        attributes: ['amount'],
        include: [{ model: Constituent, as: 'constituent', attributes: ['code', 'name', 'unit', 'displayOrder'] }],
        order: [[{ model: Constituent, as: 'constituent' }, 'displayOrder', 'ASC']],
      }),
      ProductAdditive.findAll({
        ...byProduct,
        attributes: ['quantity', 'unit'],
        include: [
          { model: Additive, as: 'additive', attributes: ['id', 'name', 'euCode', 'category', 'functionalGroup'] },
        ],
        order: [[{ model: Additive, as: 'additive' }, 'id', 'ASC']],
      }),
      Packaging.findAll({
        ...byProduct,
        attributes: ['id', 'netWeightG', 'ean'],
        order: [
          ['netWeightG', 'ASC'],
          ['id', 'ASC'],
        ],
      }),
      DataSource.findAll({
        ...byProduct,
        attributes: ['sourceType', 'url', 'consultedOn', 'externalId'],
        order: [['id', 'ASC']],
      }),
    ]);

    const plain = (row) => row.get({ plain: true });
    const byId = (items) => [...items].sort((a, b) => a.id - b.id).map((item) => item.name);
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
      ingredients: ingredients.map(plain).map(({ percentage, labelWording, ingredient }) => ({
        name: ingredient.name,
        percentage,
        labelWording,
      })),
      constituents: constituents.map(plain).map(({ amount, constituent }) => ({
        code: constituent.code,
        name: constituent.name,
        unit: constituent.unit,
        amount,
      })),
      additives: additives.map(plain).map(({ quantity, unit, additive }) => ({
        name: additive.name,
        euCode: additive.euCode,
        category: additive.category,
        functionalGroup: additive.functionalGroup,
        quantity,
        unit,
      })),
      packagings: packagings.map(plain),
      sources: sources.map(plain),
    };
  }
}
