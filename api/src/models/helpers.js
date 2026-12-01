import { DataTypes } from 'sequelize';

/**
 * Auto-increment primary key exposed as `id` and stored in the `<table>_id` column.
 *
 * @param {string} column Column name, e.g. `product_id`.
 * @returns {import('sequelize').ModelAttributeColumnOptions}
 */
export function primaryKey(column) {
  return { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true, field: column };
}

/**
 * Mandatory foreign key (`INT NOT NULL`). The column name is derived from the attribute name
 * (`productId` → `product_id`) by the `underscored` option.
 *
 * @param {object} [options]
 * @param {boolean} [options.primaryKey] Part of a composite primary key (join tables).
 * @returns {import('sequelize').ModelAttributeColumnOptions}
 */
export function foreignKey({ primaryKey: isPrimaryKey = false } = {}) {
  return { type: DataTypes.INTEGER, allowNull: false, primaryKey: isPrimaryKey };
}
