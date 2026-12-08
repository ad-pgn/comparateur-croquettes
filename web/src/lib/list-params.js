/**
 * Helpers for the lists of the back office (issue #95): sorting and pagination go through the address
 * (`?sort=-name&page=2`), so that a list can be shared, bookmarked and reloaded without losing its state.
 * The API checks these values again (docs/api-contract.md, section 3).
 */

/**
 * Sort state of a column, for the `aria-sort` attribute of its header.
 *
 * @param {string} sort Current sort, e.g. `name` or `-name`.
 * @param {string} field Sort field of the column.
 * @returns {'ascending' | 'descending' | 'none'}
 */
export function columnSortState(sort, field) {
  if (sort === field) {
    return 'ascending';
  }
  if (sort === `-${field}`) {
    return 'descending';
  }
  return 'none';
}

/**
 * Sort after activating a column header: ascending first, then the order is reversed at each activation.
 *
 * @param {string} sort Current sort.
 * @param {string} field Sort field of the column.
 * @returns {string}
 */
export function nextSort(sort, field) {
  return sort === field ? `-${field}` : field;
}

/**
 * Page numbers shown by the pagination: the first and last pages, and the pages around the current one.
 * `null` stands for a gap (shown as « … »). Example: page 6 of 12 → `[1, null, 5, 6, 7, null, 12]`.
 *
 * @param {number} page Current page, from 1.
 * @param {number} totalPages
 * @returns {(number | null)[]}
 */
export function paginationItems(page, totalPages) {
  const shown = new Set([1, totalPages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= totalPages));
  const pages = [...shown].sort((a, b) => a - b);

  const items = [];
  for (const [index, number] of pages.entries()) {
    const previous = pages[index - 1];
    if (previous !== undefined && number - previous === 2) {
      items.push(previous + 1); // A gap of one page: show the page rather than « … ».
    } else if (previous !== undefined && number - previous > 2) {
      items.push(null);
    }
    items.push(number);
  }
  return items;
}

/**
 * Address of a list with some parameters changed. Changing anything other than the page goes back to page 1
 * (the old page may no longer exist). Empty values and default values are left out, to keep short addresses.
 *
 * @param {string} pathname e.g. `/back-office/produits`.
 * @param {Record<string, string | undefined>} current Current parameters of the address.
 * @param {Record<string, string | number | undefined>} changes
 * @param {Record<string, string | number>} [defaults] Values that are not written in the address.
 * @returns {string}
 */
export function listHref(pathname, current, changes, defaults = { page: 1, sort: 'name' }) {
  const values = { ...current, ...changes };
  if (Object.keys(changes).some((key) => key !== 'page')) {
    delete values.page;
  }

  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === '' || String(value) === String(defaults[key])) {
      continue;
    }
    params.set(key, String(value));
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
