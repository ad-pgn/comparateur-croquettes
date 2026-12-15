import { defineCatalogueModels } from './catalogue.js';
import { defineCompositionModels } from './composition.js';
import { defineJoinModels } from './joins.js';
import { definePricingModels } from './pricing.js';
import { defineReferenceModels } from './reference.js';
import { defineUserModels } from './users.js';

/**
 * Defines every model and their associations on a Sequelize instance.
 *
 * Models describe the tables created by `database/init/01-schema.sql` (one model per table,
 * same column names and types); they never create or alter tables.
 * `tests/integration/models.test.js` checks that both stay aligned.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function initModels(sequelize) {
  const models = {
    ...defineReferenceModels(sequelize),
    ...defineCompositionModels(sequelize),
    ...defineCatalogueModels(sequelize),
    ...definePricingModels(sequelize),
    ...defineUserModels(sequelize),
    ...defineJoinModels(sequelize),
  };

  defineAssociations(models);
  return models;
}

/**
 * @param {ReturnType<typeof initModels>} models
 */
function defineAssociations(models) {
  const {
    Species,
    FoodType,
    LifeStage,
    BodySize,
    SpecificNeed,
    Ingredient,
    Additive,
    Constituent,
    Brand,
    ProductLine,
    Product,
    Packaging,
    Seller,
    PriceRecord,
    DataSource,
    UserAccount,
    Comparison,
    SavedSearch,
    PasswordResetToken,
    Session,
    ProductLifeStage,
    ProductBodySize,
    ProductSpecificNeed,
    ProductIngredient,
    ProductAdditive,
    ProductConstituent,
    Favorite,
    ComparisonProduct,
  } = models;

  /** One-to-many association, declared on both sides. */
  const oneToMany = (parent, child, foreignKey, { as, inverseAs }) => {
    parent.hasMany(child, { foreignKey, as });
    child.belongsTo(parent, { foreignKey, as: inverseAs });
  };

  // Reference data
  oneToMany(Species, LifeStage, 'speciesId', { as: 'lifeStages', inverseAs: 'species' });
  oneToMany(Species, BodySize, 'speciesId', { as: 'bodySizes', inverseAs: 'species' });

  // Catalogue
  oneToMany(Brand, ProductLine, 'brandId', { as: 'productLines', inverseAs: 'brand' });
  oneToMany(ProductLine, Product, 'productLineId', { as: 'products', inverseAs: 'productLine' });
  oneToMany(Species, Product, 'speciesId', { as: 'products', inverseAs: 'species' });
  oneToMany(FoodType, Product, 'foodTypeId', { as: 'products', inverseAs: 'foodType' });
  oneToMany(Product, Packaging, 'productId', { as: 'packagings', inverseAs: 'product' });

  // Prices and traceability
  oneToMany(Packaging, PriceRecord, 'packagingId', { as: 'priceRecords', inverseAs: 'packaging' });
  oneToMany(Seller, PriceRecord, 'sellerId', { as: 'priceRecords', inverseAs: 'seller' });
  oneToMany(Product, DataSource, 'productId', { as: 'dataSources', inverseAs: 'product' });

  // Users
  oneToMany(UserAccount, Comparison, 'userAccountId', { as: 'comparisons', inverseAs: 'userAccount' });
  oneToMany(UserAccount, SavedSearch, 'userAccountId', { as: 'savedSearches', inverseAs: 'userAccount' });
  oneToMany(UserAccount, PasswordResetToken, 'userAccountId', {
    as: 'passwordResetTokens',
    inverseAs: 'userAccount',
  });
  oneToMany(UserAccount, Session, 'userAccountId', { as: 'sessions', inverseAs: 'userAccount' });

  /** Many-to-many association through a join model, declared on both sides. */
  const manyToMany = (left, right, through, { leftKey, rightKey, as, inverseAs }) => {
    left.belongsToMany(right, { through, foreignKey: leftKey, otherKey: rightKey, as });
    right.belongsToMany(left, { through, foreignKey: rightKey, otherKey: leftKey, as: inverseAs });
  };

  manyToMany(Product, LifeStage, ProductLifeStage, {
    leftKey: 'productId',
    rightKey: 'lifeStageId',
    as: 'lifeStages',
    inverseAs: 'products',
  });
  manyToMany(Product, BodySize, ProductBodySize, {
    leftKey: 'productId',
    rightKey: 'bodySizeId',
    as: 'bodySizes',
    inverseAs: 'products',
  });
  manyToMany(Product, SpecificNeed, ProductSpecificNeed, {
    leftKey: 'productId',
    rightKey: 'specificNeedId',
    as: 'specificNeeds',
    inverseAs: 'products',
  });
  manyToMany(Product, Ingredient, ProductIngredient, {
    leftKey: 'productId',
    rightKey: 'ingredientId',
    as: 'ingredients',
    inverseAs: 'products',
  });
  manyToMany(Product, Additive, ProductAdditive, {
    leftKey: 'productId',
    rightKey: 'additiveId',
    as: 'additives',
    inverseAs: 'products',
  });
  manyToMany(Product, Constituent, ProductConstituent, {
    leftKey: 'productId',
    rightKey: 'constituentId',
    as: 'constituents',
    inverseAs: 'products',
  });
  manyToMany(UserAccount, Product, Favorite, {
    leftKey: 'userAccountId',
    rightKey: 'productId',
    as: 'favoriteProducts',
    inverseAs: 'favoritedBy',
  });
  manyToMany(Comparison, Product, ComparisonProduct, {
    leftKey: 'comparisonId',
    rightKey: 'productId',
    as: 'products',
    inverseAs: 'comparisons',
  });

  // Direct access to the join tables that carry their own values
  // (filters on a constituent value, ingredient order on the label, comparison order, date of a favourite).
  oneToMany(Product, ProductConstituent, 'productId', { as: 'constituentValues', inverseAs: 'product' });
  oneToMany(Constituent, ProductConstituent, 'constituentId', {
    as: 'productValues',
    inverseAs: 'constituent',
  });
  oneToMany(Product, ProductIngredient, 'productId', { as: 'ingredientLines', inverseAs: 'product' });
  oneToMany(Ingredient, ProductIngredient, 'ingredientId', { as: 'usages', inverseAs: 'ingredient' });
  oneToMany(Product, ProductAdditive, 'productId', { as: 'additiveLines', inverseAs: 'product' });
  oneToMany(Additive, ProductAdditive, 'additiveId', { as: 'usages', inverseAs: 'additive' });
  oneToMany(Comparison, ComparisonProduct, 'comparisonId', { as: 'items', inverseAs: 'comparison' });
  // Products of a saved comparison, read line by line in their order (US-13).
  oneToMany(Product, ComparisonProduct, 'productId', { as: 'comparisonLines', inverseAs: 'product' });
  // Favourites of a member with their products (US-11).
  oneToMany(Product, Favorite, 'productId', { as: 'favoriteLines', inverseAs: 'product' });
}
