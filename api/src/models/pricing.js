import { DataTypes } from 'sequelize';
import { foreignKey, primaryKey } from './helpers.js';

/**
 * Prices and traceability: sellers, dated prices and data sources.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function definePricingModels(sequelize) {
  const Seller = sequelize.define(
    'Seller',
    {
      id: primaryKey('seller_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
      websiteUrl: { type: DataTypes.STRING(2048), allowNull: true },
    },
    { tableName: 'seller' },
  );

  const PriceRecord = sequelize.define(
    'PriceRecord',
    {
      id: primaryKey('price_record_id'),
      price: { type: DataTypes.DECIMAL(7, 2), allowNull: false },
      priceType: { type: DataTypes.STRING(20), allowNull: false },
      recordedOn: { type: DataTypes.DATEONLY, allowNull: false },
      url: { type: DataTypes.STRING(2048), allowNull: false },
      packagingId: foreignKey(),
      sellerId: foreignKey(),
    },
    { tableName: 'price_record' },
  );

  const DataSource = sequelize.define(
    'DataSource',
    {
      id: primaryKey('data_source_id'),
      sourceType: { type: DataTypes.STRING(30), allowNull: false },
      url: { type: DataTypes.STRING(2048), allowNull: true },
      consultedOn: { type: DataTypes.DATEONLY, allowNull: false },
      externalId: { type: DataTypes.STRING(100), allowNull: true },
      productId: foreignKey(),
    },
    { tableName: 'data_source' },
  );

  return { Seller, PriceRecord, DataSource };
}
