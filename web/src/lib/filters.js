/**
 * Filters of the results page (US-02 and US-03, screens E2 and E2b): the state of the filters, read from the address and
 * written back into it, turned into the parameters of the API, and the active filters shown as removable tags.
 * Only pure functions: they are unit tested.
 *
 * The address is in French and is the one a `GET` form gives: a list is a repeated parameter
 * (`?stade=2&gabarit=4&gabarit=5`), a range is two fields (`proteines-min=25&proteines-max=30`).
 */

/** Lists of choices: parameter of the address, parameter of the API, title of the section. */
export const LIST_FILTERS = [
  { key: 'lifeStage', param: 'stade', apiParam: 'lifeStage', title: 'Stade de vie' },
  { key: 'bodySize', param: 'gabarit', apiParam: 'bodySize', title: 'Gabarit' },
  { key: 'need', param: 'besoin', apiParam: 'need', title: 'Besoins spécifiques' },
  { key: 'brand', param: 'marque', apiParam: 'brand', title: 'Marques' },
  { key: 'productLine', param: 'gamme', apiParam: 'productLine', title: 'Gamme' },
];

/** Constituents that can be filtered by a range (US-02), with their name in the address. */
export const RANGE_FILTERS = [
  { code: 'protein', param: 'proteines', label: 'Protéines' },
  { code: 'fat', param: 'matieres-grasses', label: 'Matières grasses' },
  { code: 'fibre', param: 'cellulose', label: 'Cellulose' },
  { code: 'ash', param: 'cendres', label: 'Cendres' },
];

/** Exclusions (US-03): ingredients and additives of the normalised lists, by id. */
export const EXCLUSION_FILTERS = [
  { key: 'excludeIngredient', param: 'sans-ingredient', apiParam: 'excludeIngredients', type: 'ingrédient' },
  { key: 'excludeAdditive', param: 'sans-additif', apiParam: 'excludeAdditives', type: 'additif' },
];

/**
 * Functional groups of additives that can be left out (US-03). The values are the names of the groups in the
 * reference list of additives.
 */
export const FUNCTIONAL_GROUPS = [
  { value: 'colorants', label: 'Sans colorants' },
  { value: 'conservateurs', label: 'Sans conservateurs' },
];

/** Warning of the exclusions (RG-14), shown with them. */
export const EXCLUSION_WARNING =
  'Ce filtre ne tient pas compte des traces ni des contaminations croisées, et ne remplace pas l’avis d’un vétérinaire.';

const GRAIN_FREE_PARAM = 'sans-cereales';
const GROUP_PARAM = 'sans-groupe';
const MAX_PRICE_PARAM = 'prix-max';

/** A decimal number typed in French or in English (`8,5` or `8.5`), between 0 and 9 999. */
const DECIMAL = /^\d{1,4}([.,]\d{1,3})?$/;

/**
 * Number of a field, or `null` when it is empty or not a number.
 *
 * @param {string | undefined} text
 */
export function parseDecimal(text) {
  const value = (text ?? '').trim();
  return DECIMAL.test(value) ? Number(value.replace(',', '.')) : null;
}

/** Text of a number for a field and for the address: « 8.5 ». */
function decimalText(value) {
  return value === null ? '' : String(value);
}

/** All the values of a parameter: Next.js gives a text for one, an array for several. */
function all(value) {
  if (value === undefined) {
    return [];
  }
  return Array.isArray(value) ? value : [value];
}

function single(value) {
  return Array.isArray(value) ? value[0] : value;
}

/** Empty state: no filter. */
export function emptyFilters() {
  return {
    lifeStage: [],
    bodySize: [],
    need: [],
    brand: [],
    productLine: [],
    grainFree: false,
    excludeIngredient: [],
    excludeAdditive: [],
    excludeGroup: [],
    ranges: Object.fromEntries(RANGE_FILTERS.map(({ code }) => [code, { min: null, max: null }])),
    maxPricePerKg: null,
  };
}

/**
 * Reads the filters of the address. Invalid values are left out, so that a shared or typed address never fails:
 * an id that is not a number, a range whose minimum exceeds its maximum, a price that is not positive.
 *
 * @param {Record<string, string | string[] | undefined>} searchParams
 */
export function readFilters(searchParams) {
  const filters = emptyFilters();
  for (const { key, param } of [...LIST_FILTERS, ...EXCLUSION_FILTERS]) {
    const ids = all(searchParams[param])
      .flatMap((value) => value.split(','))
      .filter((value) => /^\d+$/.test(value) && Number(value) >= 1)
      .map(Number);
    filters[key] = [...new Set(ids)].slice(0, 50);
  }
  filters.grainFree = single(searchParams[GRAIN_FREE_PARAM]) === '1';
  const groups = all(searchParams[GROUP_PARAM]);
  filters.excludeGroup = FUNCTIONAL_GROUPS.map((group) => group.value).filter((value) => groups.includes(value));
  for (const { code, param } of RANGE_FILTERS) {
    const min = parseDecimal(single(searchParams[`${param}-min`]));
    const max = parseDecimal(single(searchParams[`${param}-max`]));
    filters.ranges[code] = min !== null && max !== null && min > max ? { min: null, max: null } : { min, max };
  }
  const price = parseDecimal(single(searchParams[MAX_PRICE_PARAM]));
  filters.maxPricePerKg = price !== null && price > 0 ? price : null;
  return filters;
}

/**
 * Parameters of the address for the filters, in a stable order (lists, grain-free, ranges, price).
 *
 * @param {ReturnType<typeof emptyFilters>} filters
 * @returns {[string, string][]}
 */
export function filterParams(filters) {
  const params = [];
  for (const { key, param } of LIST_FILTERS) {
    for (const id of filters[key]) {
      params.push([param, String(id)]);
    }
  }
  if (filters.grainFree) {
    params.push([GRAIN_FREE_PARAM, '1']);
  }
  for (const value of filters.excludeGroup) {
    params.push([GROUP_PARAM, value]);
  }
  for (const { key, param } of EXCLUSION_FILTERS) {
    for (const id of filters[key]) {
      params.push([param, String(id)]);
    }
  }
  for (const { code, param } of RANGE_FILTERS) {
    const { min, max } = filters.ranges[code];
    if (min !== null) {
      params.push([`${param}-min`, decimalText(min)]);
    }
    if (max !== null) {
      params.push([`${param}-max`, decimalText(max)]);
    }
  }
  if (filters.maxPricePerKg !== null) {
    params.push([MAX_PRICE_PARAM, decimalText(filters.maxPricePerKg)]);
  }
  return params;
}

/**
 * Parameters of `GET /api/products` for the filters (see the API contract).
 *
 * @param {ReturnType<typeof emptyFilters>} filters
 * @returns {[string, string][]} `range` is repeated, once per constituent.
 */
export function filtersToApi(filters) {
  const params = [];
  for (const { key, apiParam } of LIST_FILTERS) {
    if (filters[key].length > 0) {
      params.push([apiParam, filters[key].join(',')]);
    }
  }
  if (filters.grainFree) {
    params.push(['grainFree', 'true']);
  }
  for (const { key, apiParam } of EXCLUSION_FILTERS) {
    if (filters[key].length > 0) {
      params.push([apiParam, filters[key].join(',')]);
    }
  }
  if (filters.excludeGroup.length > 0) {
    params.push(['excludeFunctionalGroups', filters.excludeGroup.join(',')]);
  }
  for (const { code } of RANGE_FILTERS) {
    const { min, max } = filters.ranges[code];
    if (min !== null || max !== null) {
      params.push(['range', `${code}:${decimalText(min)}:${decimalText(max)}`]);
    }
  }
  if (filters.maxPricePerKg !== null) {
    params.push(['maxPricePerKg', decimalText(filters.maxPricePerKg)]);
  }
  return params;
}

/**
 * Parameters of the address for the filters of a search of the API: the reverse of {@link filtersToApi}, used to
 * run a saved search again (US-C1). The values are read again by {@link readFilters}, which leaves out the invalid
 * ones.
 *
 * @param {Record<string, string | string[]>} criteria Criteria of `GET /api/products`, e.g. `{ lifeStage: '2,3' }`.
 * @returns {Record<string, string | string[]>}
 */
export function filterParamsOfApi(criteria) {
  const text = (key) => (typeof criteria[key] === 'string' ? criteria[key] : undefined);
  const params = {};
  for (const { apiParam, param } of [...LIST_FILTERS, ...EXCLUSION_FILTERS]) {
    if (text(apiParam)) {
      params[param] = text(apiParam);
    }
  }
  if (text('grainFree') === 'true') {
    params[GRAIN_FREE_PARAM] = '1';
  }
  if (text('excludeFunctionalGroups')) {
    params[GROUP_PARAM] = text('excludeFunctionalGroups').split(',');
  }
  for (const value of [criteria.range ?? []].flat()) {
    const [code, min, max] = String(value).split(':');
    const range = RANGE_FILTERS.find((item) => item.code === code);
    if (range && min) {
      params[`${range.param}-min`] = min;
    }
    if (range && max) {
      params[`${range.param}-max`] = max;
    }
  }
  if (text('maxPricePerKg')) {
    params[MAX_PRICE_PARAM] = text('maxPricePerKg');
  }
  return params;
}

/** Number of active choices: shown on the « Filtres (n) » button of the mobile screen. */
export function activeFilterCount(filters) {
  const lists = LIST_FILTERS.reduce((total, { key }) => total + filters[key].length, 0);
  const ranges = RANGE_FILTERS.filter(({ code }) => {
    const { min, max } = filters.ranges[code];
    return min !== null || max !== null;
  }).length;
  return (
    lists + ranges + exclusionCount(filters) + (filters.grainFree ? 1 : 0) + (filters.maxPricePerKg !== null ? 1 : 0)
  );
}

/** Number of exclusions (US-03): the RG-14 warning is shown as soon as there is one. */
export function exclusionCount(filters) {
  return filters.excludeIngredient.length + filters.excludeAdditive.length + filters.excludeGroup.length;
}

/**
 * Name of an excluded ingredient or additive: « Poulet », « Fer (3b103) ».
 *
 * @param {{ name: string, euCode?: string | null }} item
 */
export function exclusionName(item) {
  return item.euCode ? `${item.name} (${item.euCode})` : item.name;
}

/**
 * Adds or removes an exclusion.
 *
 * @param {ReturnType<typeof emptyFilters>} filters
 * @param {'excludeIngredient' | 'excludeAdditive' | 'excludeGroup'} key
 * @param {number | string} value Id, or name of a functional group.
 * @param {boolean} excluded
 */
export function toggleExclusion(filters, key, value, excluded) {
  const values = excluded ? [...new Set([...filters[key], value])] : filters[key].filter((item) => item !== value);
  return { ...filters, [key]: values };
}

/**
 * Product lines that can be chosen: only those of the brands checked (E2b, annotation 1).
 *
 * @param {{ id: number, brandId: number }[]} productLines
 * @param {number[]} brandIds
 */
export function availableProductLines(productLines, brandIds) {
  return productLines.filter((line) => brandIds.includes(line.brandId));
}

/**
 * Checks a brand or not. Unchecking a brand also removes its product lines, which are no longer offered.
 *
 * @param {ReturnType<typeof emptyFilters>} filters
 * @param {'lifeStage' | 'bodySize' | 'need' | 'brand' | 'productLine'} key
 * @param {number} id
 * @param {boolean} checked
 * @param {{ id: number, brandId: number }[]} [productLines]
 */
export function toggleChoice(filters, key, id, checked, productLines = []) {
  const values = checked ? [...new Set([...filters[key], id])] : filters[key].filter((value) => value !== id);
  const next = { ...filters, [key]: values };
  if (key === 'brand' && !checked) {
    const kept = availableProductLines(productLines, values).map((line) => line.id);
    next.productLine = filters.productLine.filter((lineId) => kept.includes(lineId));
  }
  return next;
}

const number = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

/** « 25 à 30 % », « 15 % au plus », « 5 % au moins ». */
function rangeText({ min, max }) {
  if (min !== null && max !== null) {
    return `${number.format(min)} à ${number.format(max)} %`;
  }
  return min !== null ? `${number.format(min)} % au moins` : `${number.format(max)} % au plus`;
}

/**
 * Active filters as removable tags (E2, annotation 3): label, and the filters without this one.
 *
 * @param {ReturnType<typeof emptyFilters>} filters
 * @param {object} options Choices of the filters (`lifeStage`, `bodySize`, `need`, `brand`, `productLine`: lists of
 *   `{ id, name }`; `excludeIngredient`, `excludeAdditive`: the excluded items, with their names).
 * @returns {{ key: string, label: string, filters: ReturnType<typeof emptyFilters> }[]}
 */
export function activeFilterTags(filters, options) {
  const tags = [];
  for (const { key } of LIST_FILTERS) {
    for (const id of filters[key]) {
      const choice = options[key].find((item) => item.id === id);
      if (choice) {
        tags.push({
          key: `${key}-${id}`,
          label: choice.name,
          filters: toggleChoice(filters, key, id, false, options.productLine),
        });
      }
    }
  }
  if (filters.grainFree) {
    tags.push({ key: 'grainFree', label: 'Sans céréales', filters: { ...filters, grainFree: false } });
  }
  for (const group of FUNCTIONAL_GROUPS.filter(({ value }) => filters.excludeGroup.includes(value))) {
    tags.push({
      key: `excludeGroup-${group.value}`,
      label: group.label,
      filters: toggleExclusion(filters, 'excludeGroup', group.value, false),
    });
  }
  for (const { key } of EXCLUSION_FILTERS) {
    for (const id of filters[key]) {
      const item = (options[key] ?? []).find((choice) => choice.id === id);
      tags.push({
        key: `${key}-${id}`,
        label: `Sans ${item ? exclusionName(item) : `élément n° ${id}`}`,
        filters: toggleExclusion(filters, key, id, false),
      });
    }
  }
  for (const { code, label } of RANGE_FILTERS) {
    const range = filters.ranges[code];
    if (range.min !== null || range.max !== null) {
      tags.push({
        key: `range-${code}`,
        label: `${label} : ${rangeText(range)}`,
        filters: { ...filters, ranges: { ...filters.ranges, [code]: { min: null, max: null } } },
      });
    }
  }
  if (filters.maxPricePerKg !== null) {
    tags.push({
      key: 'maxPricePerKg',
      label: `Prix au kilo : ${number.format(filters.maxPricePerKg)} € au plus`,
      filters: { ...filters, maxPricePerKg: null },
    });
  }
  return tags;
}
