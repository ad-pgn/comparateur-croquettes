import { activeFilterCount, exclusionCount, filterParamsOfApi } from './filters';
import { SORTS, apiQueryOf, hasFilters, readSearchParams, searchHref } from './search';

/**
 * Saved searches (US-C1): what is sent to the API from the results page, and how a saved search is shown and run
 * again. Only pure functions: they are unit tested.
 *
 * A search is saved as the criteria of `GET /api/products` (`{ q: 'saumon', lifeStage: '2' }`): the API checks them
 * with the rules of the search itself. Never the results nor the page: running it again gives the products of the day.
 */

/** Same limits as the API. */
export const SAVED_SEARCH_NAME_MAX = 100;
export const SAVED_SEARCH_MAX = 20;

/** Default sort of the API: not saved. */
const DEFAULT_API_SORT = 'name';

/**
 * Whether the search shown can be saved: a text, a filter or an exclusion; a sort alone is not a search.
 *
 * @param {{ q: string, filters: object }} current State of the results page.
 */
export function canSaveSearch({ q, filters }) {
  return q.length > 0 || hasFilters(filters);
}

/**
 * Criteria of the search shown, for `POST /api/me/searches`: the parameters of the API without the page. A repeated
 * parameter (`range`) becomes a list.
 *
 * @param {{ q: string, tri: string, filters: object }} current State of the results page.
 * @returns {Record<string, string | string[]>}
 */
export function searchCriteria({ q, tri, filters }) {
  const apiSort = (SORTS.find((sort) => sort.value === tri) ?? SORTS[0]).apiSort;
  const criteria = {};
  for (const [key, value] of apiQueryOf({ q, filters, apiSort })) {
    if (key === 'page' || (key === 'sort' && value === DEFAULT_API_SORT)) {
      continue;
    }
    if (key === 'range') {
      criteria.range = [...(criteria.range ?? []), value];
    } else {
      criteria[key] = value;
    }
  }
  return criteria;
}

/**
 * State of the results page for saved criteria. The values are read as an address would be: a value that the site no
 * longer knows is left out, without error.
 *
 * @param {Record<string, string | string[]>} criteria
 */
function stateOf(criteria) {
  const sort = SORTS.find((item) => item.apiSort === criteria.sort);
  return readSearchParams({
    ...(typeof criteria.q === 'string' ? { q: criteria.q } : {}),
    ...filterParamsOfApi(criteria),
    ...(sort ? { tri: sort.value } : {}),
  });
}

/**
 * Address of the results page that runs a saved search again (« Relancer »), on its first page.
 *
 * @param {Record<string, string | string[]>} criteria
 */
export function savedSearchHref(criteria) {
  return searchHref(stateOf(criteria), {});
}

/**
 * Summary of the criteria of a saved search: « Texte « saumon », 3 filtres, 1 exclusion, tri : prix au kilo
 * croissant ».
 *
 * @param {Record<string, string | string[]>} criteria
 */
export function savedSearchSummary(criteria) {
  const { q, tri, filters } = stateOf(criteria);
  const exclusions = exclusionCount(filters);
  const choices = activeFilterCount(filters) - exclusions;
  const parts = [];
  if (q) {
    parts.push(`Texte « ${q} »`);
  }
  if (choices > 0) {
    parts.push(`${choices} filtre${choices > 1 ? 's' : ''}`);
  }
  if (exclusions > 0) {
    parts.push(`${exclusions} exclusion${exclusions > 1 ? 's' : ''}`);
  }
  const sort = SORTS.find((item) => item.value === tri);
  if (sort && sort !== SORTS[0]) {
    parts.push(`tri : ${sort.label.charAt(0).toLowerCase()}${sort.label.slice(1)}`);
  }
  if (parts.length === 0) {
    return 'Toutes les croquettes';
  }
  const text = parts.join(', ');
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const frenchDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' });

/** Date of a saved search: « Enregistrée le 15/12/2026 ». */
export function savedSearchMeta({ createdAt }) {
  return `Enregistrée le ${frenchDate.format(new Date(createdAt))}`;
}

/**
 * Error of the name of a search to save, checked before sending; the API checks it again.
 *
 * @param {string} name
 * @returns {string | null}
 */
export function savedSearchNameError(name) {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return 'Indiquez un nom pour retrouver cette recherche.';
  }
  return trimmed.length > SAVED_SEARCH_NAME_MAX ? 'Indiquez un nom de 100 caractères au plus.' : null;
}
