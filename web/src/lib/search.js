import { listHref } from './list-params';
import { formatDay } from './prices';

/**
 * Results page of the public site (screen E2, US-01 and US-04): address of the page, sorts, checks of the search
 * and what a result card shows. Only pure functions: they are unit tested.
 *
 * The address is in French and can be shared: `/croquettes?q=maxi&tri=prix&page=2`. The API parameters stay
 * inside the site.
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

const DEFAULTS = { page: 1, tri: 'nom' };

/** One value of the address: Next.js gives an array for a repeated parameter; the first one is kept. */
function single(value) {
  return Array.isArray(value) ? value[0] : value;
}

/**
 * Reads the address of the results page. Unknown values fall back to the defaults: a shared or typed address never
 * gives an error page.
 *
 * @param {Record<string, string | string[] | undefined>} searchParams
 * @returns {{ q: string, tri: string, page: number, error: string | null, apiQuery: Record<string, string> | null }}
 *   `apiQuery` is `null` when the search is too short: the API is not called.
 */
export function readSearchParams(searchParams) {
  const q = (single(searchParams.q) ?? '').trim().slice(0, SEARCH_MAX);
  const sort = SORTS.find((item) => item.value === single(searchParams.tri)) ?? SORTS[0];
  const pageNumber = Number(single(searchParams.page));
  const page = Number.isInteger(pageNumber) && pageNumber >= 1 ? pageNumber : 1;

  if (q.length > 0 && q.length < SEARCH_MIN) {
    return { q, tri: sort.value, page, error: `Saisissez au moins ${SEARCH_MIN} caractères.`, apiQuery: null };
  }
  const apiQuery = { sort: sort.apiSort, page: String(page) };
  if (q) {
    apiQuery.q = q;
  }
  return { q, tri: sort.value, page, error: null, apiQuery };
}

/**
 * Address of the results page with some parameters changed; another search or sort goes back to page 1.
 *
 * @param {{ q?: string, tri?: string, page?: number }} current
 * @param {{ q?: string, tri?: string, page?: number }} changes
 */
export function searchHref(current, changes) {
  return listHref(RESULTS_PATH, current, changes, DEFAULTS);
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
