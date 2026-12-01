import { DataTypes } from 'sequelize';
import { foreignKey } from './helpers.js';

/**
 * Join tables of the many-to-many associations. Their primary key is the pair of foreign keys.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function defineJoinModels(sequelize) {
  const ProductLifeStage = sequelize.define(
    'ProductLifeStage',
    {
      productId: foreignKey({ primaryKey: true }),
      lifeStageId: foreignKey({ primaryKey: true }),
    },
    { tableName: 'product_life_stage' },
  );

  const ProductBodySize = sequelize.define(
    'ProductBodySize',
    {
      productId: foreignKey({ primaryKey: true }),
      bodySizeId: foreignKey({ primaryKey: true }),
    },
    { tableName: 'product_body_size' },
  );

  const ProductSpecificNeed = sequelize.define(
    'ProductSpecificNeed',
    {
      productId: foreignKey({ primaryKey: true }),
      specificNeedId: foreignKey({ primaryKey: true }),
    },
    { tableName: 'product_specific_need' },
  );

  const ProductIngredient = sequelize.define(
    'ProductIngredient',
    {
      productId: foreignKey({ primaryKey: true }),
      ingredientId: foreignKey({ primaryKey: true }),
      labelOrder: { type: DataTypes.SMALLINT, allowNull: false },
      percentage: { type: DataTypes.DECIMAL(5, 2), allowNull: true },
      labelWording: { type: DataTypes.STRING(255), allowNull: true },
    },
    { tableName: 'product_ingredient' },
  );

  const ProductAdditive = sequelize.define(
    'ProductAdditive',
    {
      productId: foreignKey({ primaryKey: true }),
      additiveId: foreignKey({ primaryKey: true }),
      quantity: { type: DataTypes.DECIMAL(10, 3), allowNull: true },
      unit: { type: DataTypes.STRING(20), allowNull: true },
    },
    { tableName: 'product_additive' },
  );

  const ProductConstituent = sequelize.define(
    'ProductConstituent',
    {
      productId: foreignKey({ primaryKey: true }),
      constituentId: foreignKey({ primaryKey: true }),
      amount: { type: DataTypes.DECIMAL(10, 3), allowNull: false },
    },
    { tableName: 'product_constituent' },
  );

  const Favorite = sequelize.define(
    'Favorite',
    {
      userAccountId: foreignKey({ primaryKey: true }),
      productId: foreignKey({ primaryKey: true }),
    },
    { tableName: 'favorite', timestamps: true, createdAt: 'addedAt', updatedAt: false },
  );

  const ComparisonProduct = sequelize.define(
    'ComparisonProduct',
    {
      comparisonId: foreignKey({ primaryKey: true }),
      productId: foreignKey({ primaryKey: true }),
      displayOrder: { type: DataTypes.SMALLINT, allowNull: false },
    },
    { tableName: 'comparison_product' },
  );

  return {
    ProductLifeStage,
    ProductBodySize,
    ProductSpecificNeed,
    ProductIngredient,
    ProductAdditive,
    ProductConstituent,
    Favorite,
    ComparisonProduct,
  };
}
