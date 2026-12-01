import { DataTypes } from 'sequelize';
import { primaryKey } from './helpers.js';

/**
 * Composition: ingredients, additives and analytical constituents.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function defineCompositionModels(sequelize) {
  const Ingredient = sequelize.define(
    'Ingredient',
    {
      id: primaryKey('ingredient_id'),
      name: { type: DataTypes.STRING(150), allowNull: false },
    },
    { tableName: 'ingredient' },
  );

  const Additive = sequelize.define(
    'Additive',
    {
      id: primaryKey('additive_id'),
      name: { type: DataTypes.STRING(150), allowNull: false },
      euCode: { type: DataTypes.STRING(20), allowNull: true },
      category: { type: DataTypes.STRING(50), allowNull: false },
      functionalGroup: { type: DataTypes.STRING(100), allowNull: true },
    },
    { tableName: 'additive' },
  );

  const Constituent = sequelize.define(
    'Constituent',
    {
      id: primaryKey('constituent_id'),
      code: { type: DataTypes.STRING(30), allowNull: false },
      name: { type: DataTypes.STRING(100), allowNull: false },
      unit: { type: DataTypes.STRING(20), allowNull: false },
      isMandatory: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
      displayOrder: { type: DataTypes.SMALLINT, allowNull: false },
    },
    { tableName: 'constituent' },
  );

  return { Ingredient, Additive, Constituent };
}
