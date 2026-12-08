/**
 * @typedef {object} PageMeta
 * @property {number} page
 * @property {number} pageSize
 * @property {number} totalItems Number of items matching the filters, on every page.
 * @property {number} totalPages 0 when nothing matches.
 */

/**
 * @template T
 * @typedef {object} Page
 * @property {T[]} items Items of the requested page; empty after the last page.
 * @property {PageMeta} meta Pagination metadata of the response (docs/api-contract.md, section 2).
 */

/**
 * Pagination metadata of a list.
 *
 * @param {{ page: number, pageSize: number }} query
 * @param {number} totalItems
 * @returns {PageMeta}
 */
export function pageMeta({ page, pageSize }, totalItems) {
  return { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) };
}

/**
 * Turns the validated list parameters into Sequelize options: `limit`, `offset` and `order`.
 *
 * The sort field is looked up in `sortColumns`: only a declared column can be used, so the request never chooses
 * what is written in the SQL query. The primary key is always added last, so that two items with the same value
 * keep the same order from one page to the next (no item shown twice or skipped).
 *
 * @param {import('../validation/list.js').ListQuery} query
 * @param {Record<string, string>} sortColumns Sort field of the API → model attribute, e.g. `{ name: 'name' }`.
 * @param {string} [primaryKey] Model attribute of the primary key.
 * @returns {{ limit: number, offset: number, order: [string, 'ASC' | 'DESC'][] }}
 */
export function toFindOptions({ page, pageSize, sort }, sortColumns, primaryKey = 'id') {
  const descending = sort.startsWith('-');
  const field = descending ? sort.slice(1) : sort;
  const column = Object.hasOwn(sortColumns, field) ? sortColumns[field] : undefined;
  if (column === undefined) {
    throw new Error(`Unknown sort field "${field}".`);
  }

  const order = [[column, descending ? 'DESC' : 'ASC']];
  if (column !== primaryKey) {
    order.push([primaryKey, 'ASC']);
  }

  return { limit: pageSize, offset: (page - 1) * pageSize, order };
}

/**
 * Reads one page of a table: the rows of the page and the total number of matching rows, in two queries
 * (`findAndCountAll`).
 *
 * @param {import('sequelize').ModelStatic<import('sequelize').Model>} model
 * @param {import('../validation/list.js').ListQuery} query
 * @param {object} options
 * @param {Record<string, string>} options.sortColumns
 * @param {string} [options.primaryKey]
 * @param {import('sequelize').WhereOptions} [options.where] Filters of the list.
 * @param {import('sequelize').FindAttributeOptions} [options.attributes] Columns read; all by default.
 * @param {import('sequelize').Includeable[]} [options.include] Associated rows read with each row (one per row).
 * @returns {Promise<Page<object>>} Rows as plain objects.
 */
export async function findPage(model, query, { sortColumns, primaryKey, where, attributes, include }) {
  const { rows, count } = await model.findAndCountAll({
    where,
    attributes,
    include,
    ...toFindOptions(query, sortColumns, primaryKey),
  });
  return { items: rows.map((row) => row.get({ plain: true })), meta: pageMeta(query, count) };
}
