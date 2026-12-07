import { z } from 'zod';

/** Page size used when the request does not give one (docs/api-contract.md, section 3). */
export const DEFAULT_PAGE_SIZE = 20;

/** Largest page size accepted: a list can never return the whole table at once. */
export const MAX_PAGE_SIZE = 50;

/**
 * Whole number of a query string, at least `min`. A repeated parameter (`?page=1&page=2`) is refused too:
 * Express gives it as an array, which is not a number.
 *
 * @param {number} min
 * @param {number} [max]
 */
function wholeNumber(min, max) {
  const schema = z.coerce
    .number({ error: 'Must be a whole number.' })
    .int('Must be a whole number.')
    .min(min, `Must be at least ${min}.`);
  return max === undefined ? schema : schema.max(max, `Must be at most ${max}.`);
}

/**
 * @typedef {object} ListQuery
 * @property {number} page Page number, from 1.
 * @property {number} pageSize Number of items per page, from 1 to {@link MAX_PAGE_SIZE}.
 * @property {string} sort Sort field; a leading `-` means descending order.
 */

/**
 * Builds the schema of the query string of a list: pagination, sorting and the filters of that list
 * (docs/api-contract.md, section 3). Unknown parameters are refused (400), like everywhere in the API.
 *
 * Only the declared sort fields are accepted: the sort value never reaches the database as such, it is
 * turned into a known column by the repository (allow list).
 *
 * @param {object} options
 * @param {readonly string[]} options.sortFields Fields the list can be sorted by, e.g. `['name']`.
 * @param {string} [options.defaultSort] Sort used when the request gives none (`name` by default).
 * @param {Record<string, import('zod').ZodType>} [options.filters] Schemas of the filters of this list.
 */
export function listQuerySchema({ sortFields, defaultSort = 'name', filters = {} }) {
  const sortValues = sortFields.flatMap((field) => [field, `-${field}`]);
  if (!sortValues.includes(defaultSort)) {
    throw new Error(`The default sort "${defaultSort}" is not one of the sort fields.`);
  }

  return z.strictObject({
    page: wholeNumber(1).default(1),
    pageSize: wholeNumber(1, MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
    sort: z.enum(sortValues, `Must be one of: ${sortValues.join(', ')}.`).default(defaultSort),
    ...filters,
  });
}
