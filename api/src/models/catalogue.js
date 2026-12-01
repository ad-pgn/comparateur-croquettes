import { DataTypes } from 'sequelize';
import { foreignKey, primaryKey } from './helpers.js';

/**
 * Catalogue: brands, product lines, products and package sizes.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function defineCatalogueModels(sequelize) {
  const Brand = sequelize.define(
    'Brand',
    {
      id: primaryKey('brand_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
      slug: { type: DataTypes.STRING(120), allowNull: false },
      websiteUrl: { type: DataTypes.STRING(2048), allowNull: true },
    },
    { tableName: 'brand' },
  );

  const ProductLine = sequelize.define(
    'ProductLine',
    {
      id: primaryKey('product_line_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
      slug: { type: DataTypes.STRING(120), allowNull: false },
      brandId: foreignKey(),
    },
    { tableName: 'product_line' },
  );

  const Product = sequelize.define(
    'Product',
    {
      id: primaryKey('product_id'),
      name: { type: DataTypes.STRING(200), allowNull: false },
      slug: { type: DataTypes.STRING(220), allowNull: false },
      labelComposition: { type: DataTypes.TEXT, allowNull: true },
      grainFree: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      // Allowed values are checked by the CHECK constraints of the schema and by the Zod schemas.
      status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'draft' },
      verificationStatus: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'unverified' },
      // Concurrent modification check (RG-18): compared with the version sent by the back office.
      version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
      productLineId: foreignKey(),
      speciesId: foreignKey(),
      foodTypeId: foreignKey(),
    },
    // created_at and updated_at are filled by Sequelize (in UTC) on create and update.
    { tableName: 'product', timestamps: true },
  );

  const Packaging = sequelize.define(
    'Packaging',
    {
      id: primaryKey('packaging_id'),
      netWeightG: { type: DataTypes.INTEGER, allowNull: false },
      ean: { type: DataTypes.STRING(14), allowNull: true },
      productId: foreignKey(),
    },
    { tableName: 'packaging' },
  );

  return { Brand, ProductLine, Product, Packaging };
}
