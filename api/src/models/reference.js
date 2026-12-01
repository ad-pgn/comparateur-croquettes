import { DataTypes } from 'sequelize';
import { foreignKey, primaryKey } from './helpers.js';

/**
 * Reference data: species, food types, life stages, sizes and specific needs.
 *
 * @param {import('sequelize').Sequelize} sequelize
 */
export function defineReferenceModels(sequelize) {
  const Species = sequelize.define(
    'Species',
    {
      id: primaryKey('species_id'),
      name: { type: DataTypes.STRING(50), allowNull: false },
    },
    { tableName: 'species' },
  );

  const FoodType = sequelize.define(
    'FoodType',
    {
      id: primaryKey('food_type_id'),
      name: { type: DataTypes.STRING(50), allowNull: false },
    },
    { tableName: 'food_type' },
  );

  const LifeStage = sequelize.define(
    'LifeStage',
    {
      id: primaryKey('life_stage_id'),
      name: { type: DataTypes.STRING(50), allowNull: false },
      speciesId: foreignKey(),
    },
    { tableName: 'life_stage' },
  );

  const BodySize = sequelize.define(
    'BodySize',
    {
      id: primaryKey('body_size_id'),
      name: { type: DataTypes.STRING(50), allowNull: false },
      speciesId: foreignKey(),
    },
    { tableName: 'body_size' },
  );

  const SpecificNeed = sequelize.define(
    'SpecificNeed',
    {
      id: primaryKey('specific_need_id'),
      name: { type: DataTypes.STRING(100), allowNull: false },
    },
    { tableName: 'specific_need' },
  );

  return { Species, FoodType, LifeStage, BodySize, SpecificNeed };
}
