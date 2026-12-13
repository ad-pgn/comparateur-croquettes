import { activeFilterCount, emptyFilters, filterParams, filtersToApi, readFilters } from './filters';
import { formatDay } from './prices';

/**
 * Results page of the public site (screen E2, US-01, US-02 and US-04): address of the page, sorts, checks of the
 * search and what a result card shows. Only pure functions: they are unit tested.
 *
 * The address is in French and can be shared: `/croquettes?q=maxi&stade=2&tri=prix&page=2`. The API parameters
 * stay inside the site; the filters are read and written by `filters.js`.
 */

export const RESULTS_PATH = '/croquettes';

/** Same limits as the API: at least 2 characters (US-01), at most 100. */
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 100;

/** Sorts of the results (US-04): value in the address, sort of the API and label of the list. */
export const SORTS = [
  { value: 'nom', apiSort: 'name', label: 'Nom' },
  { value: 'prix', apiSort: 'pricePerKg', label: 'Prix au kilo croissant' },
  { value: 'prix-decroissant', apiSort: '-pricePerKg', label: 'Prix au kilo décroissant' },
  { value: 'proteines', apiSort: '-protein', label: 'Protéines : les plus élevées' },
  { value: 'proteines-croissant', apiSort: 'protein', label: 'Protéines : les plus faibles' },
];

/** One value of the address: Next.js gives an array for a repeated parameter; the first one is kept. */
function single(value) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads the address of the results page. Unknown values fall back to the defaults: a shared or typed address never
 * gives an error page.
 *
 * @param {Record<string, string | string[] | undefined>} searchParams
 * @returns {{ q: string, tri: string, page: number, filters: object, error: string | null,
 *   apiQuery: [string, string][] | null }} `apiQuery` is `null` when the search is too short: the API is not called.
 */
export function readSearchParams(searchParams) {
  const q = (single(searchParams.q) ?? '').trim().slice(0, SEARCH_MAX);
  const sort = SORTS.find((item) => item.value === single(searchParams.tri)) ?? SORTS[0];
  const pageNumber = Number(single(searchParams.page));
  const page = Number.isInteger(pageNumber) && pageNumber >= 1 ? pageNumber : 1;
  const filters = readFilters(searchParams);
  const state = { q, tri: sort.value, page, filters };

  if (q.length > 0 && q.length < SEARCH_MIN) {
    return { ...state, error: `Saisissez au moins ${SEARCH_MIN} caractères.`, apiQuery: null };
  }
  return { ...state, error: null, apiQuery: apiQueryOf({ q, filters, apiSort: sort.apiSort, page }) };
}

/**
 * Parameters of `GET /api/products`.
 *
 * @param {{ q: string, filters: object, apiSort?: string, page?: number, pageSize?: number }} query
 * @returns {[string, string][]}
 */
export function apiQueryOf({ q, filters, apiSort = 'name', page = 1, pageSize }) {
  return [
    ...(q ? [['q', q]] : []),
    ...filtersToApi(filters),
    ['sort', apiSort],
    ['page', String(page)],
    ...(pageSize ? [['pageSize', String(pageSize)]] : []),
  ];
}

/**
 * Address of the results page with some parameters changed: another search, filter or sort goes back to page 1.
 * The default values are not written: `/croquettes` rather than `/croquettes?tri=nom&page=1`.
 *
 * @param {{ q?: string, tri?: string, page?: number, filters?: object }} current
 * @param {{ q?: string, tri?: string, page?: number, filters?: object }} changes
 */
export function searchHref(current, changes) {
  const next = { ...current, ...changes };
  const page = 'page' in changes ? next.page : 1;
  const params = new URLSearchParams();
  if (next.q) {
    params.append('q', next.q);
  }
  for (const [key, value] of filterParams(next.filters ?? emptyFilters())) {
    params.append(key, value);
  }
  if (next.tri && next.tri !== 'nom') {
    params.append('tri', next.tri);
  }
  if (page > 1) {
    params.append('page', String(page));
  }
  const query = params.toString();
  return query ? `${RESULTS_PATH}?${query}` : RESULTS_PATH;
}

/** Whether at least one filter is active: the message without result suggests removing one (E2, annotation 7). */
export function hasFilters(filters) {
  return activeFilterCount(filters) > 0;
}

/**
 * Number of results, as announced (US-02, E2 annotation 4).
 *
 * @param {number} total
 */
export function resultsLabel(total) {
  if (total === 0) {
    return 'Aucun résultat';
  }
  return `${total} résultat${total > 1 ? 's' : ''}`;
}

/** Number of body sizes of the reference list: a product for all of them shows one tag. */
const ALL_SIZES = 5;

/**
 * Tags of a result card: life stages, then sizes (« Toutes tailles » for a product suited to all of them).
 *
 * @param {{ lifeStages: string[], bodySizes: string[] }} product
 */
export function cardTags(product) {
  const sizes = product.bodySizes.length >= ALL_SIZES ? ['Toutes tailles'] : product.bodySizes;
  return [...product.lifeStages, ...sizes];
}

/**
 * Source of the price of a card: « Zooplus · relevé le 17/10/2026 ».
 *
 * @param {{ seller: { name: string }, recordedOn: string }} bestPrice
 */
export function bestPriceSource(bestPrice) {
  return `${bestPrice.seller.name} · relevé le ${formatDay(bestPrice.recordedOn)}`;
}
