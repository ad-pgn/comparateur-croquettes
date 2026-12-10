import { Op } from 'sequelize';
import { ConflictError } from '../errors/AppError.js';
import { findPage } from './pagination.js';
import { escapeLike, isReferencedRowError, translateUniqueError } from './sql.js';

/** The project covers dogs only: life stages and sizes are created for this species (02-reference-data.sql). */
const DOG_SPECIES_NAME = 'Chien';

/**
 * How each reference is stored. `usage` is the link table to products: an item used by a product cannot be
 * deleted (foreign key `ON DELETE RESTRICT`), and the list shows how many products use each item.
 * `unique` maps the name of each unique constraint of the table to the field of the API it concerns.
 *
 * @typedef {object} ReferenceTable
 * @property {string} model
 * @property {string} table
 * @property {string} idColumn
 * @property {readonly string[]} fields Fields returned by the API, besides `productCount`.
 * @property {Record<string, string>} sortColumns Sort field of the API → model attribute.
 * @property {readonly string[]} searchFields Attributes searched by `q`.
 * @property {Record<string, string>} unique
 * @property {{ table: string, column: string, field?: string, singular?: string, plural?: string }} usage
 *   Rows that use an item; `field` is the name of their number in the API (`productCount` by default).
 * @property {boolean} [dogSpecies] Items belong to a species (life stages and sizes).
 */

/** @type {Record<string, ReferenceTable>} */
export const REFERENCE_TABLES = {
  ingredients: {
    model: 'Ingredient',
    table: 'ingredient',
    idColumn: 'ingredient_id',
    fields: ['id', 'name'],
    sortColumns: { name: 'name', id: 'id' },
    searchFields: ['name'],
    unique: { uq_ingredient_name: 'name' },
    usage: { table: 'product_ingredient', column: 'ingredient_id' },
  },
  additives: {
    model: 'Additive',
    table: 'additive',
    idColumn: 'additive_id',
    fields: ['id', 'name', 'euCode', 'category', 'functionalGroup'],
    sortColumns: { name: 'name', euCode: 'euCode', id: 'id' },
    searchFields: ['name', 'euCode'],
    unique: { uq_additive_eu_code: 'euCode' },
    usage: { table: 'product_additive', column: 'additive_id' },
  },
  constituents: {
    model: 'Constituent',
    table: 'constituent',
    idColumn: 'constituent_id',
    fields: ['id', 'code', 'name', 'unit', 'isMandatory', 'displayOrder'],
    sortColumns: { displayOrder: 'displayOrder', name: 'name', code: 'code', id: 'id' },
    searchFields: ['name', 'code'],
    unique: { uq_constituent_code: 'code', uq_constituent_name: 'name' },
    usage: { table: 'product_constituent', column: 'constituent_id' },
  },
  'specific-needs': {
    model: 'SpecificNeed',
    table: 'specific_need',
    idColumn: 'specific_need_id',
    fields: ['id', 'name'],
    sortColumns: { name: 'name', id: 'id' },
    searchFields: ['name'],
    unique: { uq_specific_need_name: 'name' },
    usage: { table: 'product_specific_need', column: 'specific_need_id' },
  },
  'life-stages': {
    model: 'LifeStage',
    table: 'life_stage',
    idColumn: 'life_stage_id',
    fields: ['id', 'name'],
    sortColumns: { name: 'name', id: 'id' },
    searchFields: ['name'],
    unique: { uq_life_stage_species_name: 'name' },
    usage: { table: 'product_life_stage', column: 'life_stage_id' },
    dogSpecies: true,
  },
  sellers: {
    model: 'Seller',
    table: 'seller',
    idColumn: 'seller_id',
    fields: ['id', 'name', 'websiteUrl'],
    sortColumns: { name: 'name', id: 'id' },
    searchFields: ['name'],
    unique: { uq_seller_name: 'name' },
    usage: {
      table: 'price_record',
      column: 'seller_id',
      field: 'priceRecordCount',
      singular: 'price record',
      plural: 'price records',
    },
  },
  'body-sizes': {
    model: 'BodySize',
    table: 'body_size',
    idColumn: 'body_size_id',
    fields: ['id', 'name'],
    sortColumns: { name: 'name', id: 'id' },
    searchFields: ['name'],
    unique: { uq_body_size_species_name: 'name' },
    usage: { table: 'product_body_size', column: 'body_size_id' },
    dogSpecies: true,
  },
};

/**
 * Data access for the reference lists of the back office (US-18), one configuration per table.
 */
export class ReferenceRepository {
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
   * One page of a reference, with the number of products using each item.
   *
   * @param {string} reference
   * @param {import('../validation/list.js').ListQuery & { q?: string }} query
   */
  async list(reference, query) {
    const table = REFERENCE_TABLES[reference];
    const where = query.q
      ? { [Op.or]: table.searchFields.map((field) => ({ [field]: { [Op.like]: `%${escapeLike(query.q)}%` } })) }
      : undefined;

    return findPage(this.#model(table), query, {
      sortColumns: table.sortColumns,
      where,
      attributes: this.#attributes(table),
    });
  }

  /**
   * @param {string} reference
   * @param {number} id
   * @param {{ transaction?: import('sequelize').Transaction }} [options]
   * @returns {Promise<object | null>} The item and its `productCount`, or null.
   */
  async findById(reference, id, { transaction } = {}) {
    const table = REFERENCE_TABLES[reference];
    const row = await this.#model(table).findByPk(id, { attributes: this.#attributes(table), transaction });
    return row ? row.get({ plain: true }) : null;
  }

  /**
   * @param {string} reference
   * @param {object} values Validated fields.
   * @param {{ transaction?: import('sequelize').Transaction }} [options] Transaction of the caller (catalogue import).
   * @returns {Promise<object>} The created item.
   * @throws {ConflictError} A unique value is already used (409 `ALREADY_EXISTS`).
   */
  async create(reference, values, { transaction } = {}) {
    const table = REFERENCE_TABLES[reference];
    const data = table.dogSpecies ? { ...values, speciesId: await this.#dogSpeciesId(transaction) } : values;
    try {
      const row = await this.#model(table).create(data, { transaction });
      return this.findById(reference, row.id, { transaction });
    } catch (error) {
      throw translateUniqueError(error, table.unique);
    }
  }

  /**
   * @param {string} reference
   * @param {number} id
   * @param {object} values Validated fields to change.
   * @returns {Promise<object | null>} The updated item, or null if it does not exist.
   * @throws {ConflictError} A unique value is already used (409 `ALREADY_EXISTS`).
   */
  async update(reference, id, values) {
    const table = REFERENCE_TABLES[reference];
    try {
      // The number of updated rows does not tell whether the item exists (0 when nothing changes): it is read again.
      await this.#model(table).update(values, { where: { id } });
      return this.findById(reference, id);
    } catch (error) {
      throw translateUniqueError(error, table.unique);
    }
  }

  /**
   * Deletes an item. The foreign keys refuse the deletion of an item still used by a product, even if a product
   * started using it after the check of the service.
   *
   * @param {string} reference
   * @param {number} id
   * @returns {Promise<boolean>} False if the item does not exist.
   * @throws {ConflictError} The item is used by a product (409 `REFERENCE_IN_USE`).
   */
  async delete(reference, id) {
    const table = REFERENCE_TABLES[reference];
    try {
      return (await this.#model(table).destroy({ where: { id } })) > 0;
    } catch (error) {
      if (isReferencedRowError(error)) {
        throw new ConflictError('This item is used by at least one product and cannot be deleted.', 'REFERENCE_IN_USE');
      }
      throw error;
    }
  }

  /**
   * What uses the items of a reference, for the messages of the service.
   *
   * @param {string} reference
   * @returns {{ field: string, singular: string, plural: string }}
   */
  usage(reference) {
    const { field = 'productCount', singular = 'product', plural = 'products' } = REFERENCE_TABLES[reference].usage;
    return { field, singular, plural };
  }

  #model(table) {
    return this.#models[table.model];
  }

  /**
   * Returned fields, plus the number of products that use the item. The subquery only contains names written in
   * this file, never a value of the request.
   */
  #attributes(table) {
    const sequelize = this.#model(table).sequelize;
    const count = sequelize.literal(
      `(SELECT COUNT(*) FROM ${table.usage.table} AS usage_link ` +
        `WHERE usage_link.${table.usage.column} = ${table.model}.${table.idColumn})`,
    );
    return [...table.fields, [count, table.usage.field ?? 'productCount']];
  }

  async #dogSpeciesId(transaction) {
    const species = await this.#models.Species.findOne({ where: { name: DOG_SPECIES_NAME }, transaction });
    if (!species) {
      throw new Error(`The species "${DOG_SPECIES_NAME}" is missing from the reference data.`);
    }
    return species.id;
  }
}
