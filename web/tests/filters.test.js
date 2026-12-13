import { describe, expect, it } from 'vitest';
import {
  activeFilterCount,
  activeFilterTags,
  availableProductLines,
  emptyFilters,
  exclusionCount,
  exclusionName,
  filterParams,
  filtersToApi,
  parseDecimal,
  readFilters,
  toggleChoice,
  toggleExclusion,
} from '../src/lib/filters.js';
import { searchHref } from '../src/lib/search.js';

const options = {
  lifeStage: [
    { id: 1, name: 'Chiot' },
    { id: 2, name: 'Adulte' },
  ],
  bodySize: [{ id: 4, name: 'Grand' }],
  need: [{ id: 1, name: 'Stérilisé' }],
  brand: [
    { id: 3, name: 'Royal Canin' },
    { id: 7, name: 'Hill’s' },
  ],
  productLine: [
    { id: 12, name: 'Size Health Nutrition', brandId: 3 },
    { id: 20, name: 'Science Plan', brandId: 7 },
  ],
};

/** Filters of the address `?stade=2&gabarit=4&marque=3&gamme=12&sans-cereales=1&proteines-min=25&…`. */
function sample() {
  return readFilters({
    stade: '2',
    gabarit: ['4', '4'],
    marque: '3',
    gamme: '12',
    'sans-cereales': '1',
    'proteines-min': '25',
    'proteines-max': '30',
    'matieres-grasses-max': '15,5',
    'prix-max': '8.5',
  });
}

describe('Address of the filters (US-02)', () => {
  it('reads the filters of the address: repeated parameters, decimals with a comma or a dot', () => {
    expect(sample()).toEqual({
      lifeStage: [2],
      bodySize: [4],
      need: [],
      brand: [3],
      productLine: [12],
      grainFree: true,
      excludeIngredient: [],
      excludeAdditive: [],
      excludeGroup: [],
      ranges: {
        protein: { min: 25, max: 30 },
        fat: { min: null, max: 15.5 },
        fibre: { min: null, max: null },
        ash: { min: null, max: null },
      },
      maxPricePerKg: 8.5,
    });
    expect(readFilters({})).toEqual(emptyFilters());
  });

  it('leaves out invalid values, so that a typed address never fails', () => {
    const filters = readFilters({
      stade: ['abc', '0', '1'],
      'proteines-min': '30',
      'proteines-max': '20',
      'cendres-min': 'beaucoup',
      'prix-max': '0',
      'sans-cereales': 'oui',
    });
    expect(filters.lifeStage).toEqual([1]);
    expect(filters.ranges.protein).toEqual({ min: null, max: null });
    expect(filters.ranges.ash).toEqual({ min: null, max: null });
    expect(filters.maxPricePerKg).toBeNull();
    expect(filters.grainFree).toBe(false);
    expect(parseDecimal(' 8,5 ')).toBe(8.5);
    expect(parseDecimal('-3')).toBeNull();
  });

  it('writes the address and the parameters of the API', () => {
    const filters = sample();
    expect(filterParams(filters)).toEqual([
      ['stade', '2'],
      ['gabarit', '4'],
      ['marque', '3'],
      ['gamme', '12'],
      ['sans-cereales', '1'],
      ['proteines-min', '25'],
      ['proteines-max', '30'],
      ['matieres-grasses-max', '15.5'],
      ['prix-max', '8.5'],
    ]);
    expect(filtersToApi(filters)).toEqual([
      ['lifeStage', '2'],
      ['bodySize', '4'],
      ['brand', '3'],
      ['productLine', '12'],
      ['grainFree', 'true'],
      ['range', 'protein:25:30'],
      ['range', 'fat::15.5'],
      ['maxPricePerKg', '8.5'],
    ]);
    expect(searchHref({ q: 'maxi', tri: 'prix', page: 3, filters }, { page: 2 })).toBe(
      '/croquettes?q=maxi&stade=2&gabarit=4&marque=3&gamme=12&sans-cereales=1&proteines-min=25&proteines-max=30' +
        '&matieres-grasses-max=15.5&prix-max=8.5&tri=prix&page=2',
    );
  });

  it('counts the active choices, shown on « Filtres (n) »', () => {
    expect(activeFilterCount(sample())).toBe(8);
    expect(activeFilterCount(emptyFilters())).toBe(0);
  });
});

describe('Choices of the filters (E2, E2b)', () => {
  it('only offers the product lines of the brands checked', () => {
    expect(availableProductLines(options.productLine, [3]).map((line) => line.id)).toEqual([12]);
    expect(availableProductLines(options.productLine, [])).toEqual([]);
  });

  it('checks and unchecks a choice; unchecking a brand removes its product lines', () => {
    const filters = sample();
    expect(toggleChoice(filters, 'lifeStage', 1, true).lifeStage).toEqual([2, 1]);
    expect(toggleChoice(filters, 'lifeStage', 2, false).lifeStage).toEqual([]);
    const withoutBrand = toggleChoice(filters, 'brand', 3, false, options.productLine);
    expect(withoutBrand).toMatchObject({ brand: [], productLine: [] });
  });

  it('lists the active filters, each one removable (E2, annotation 3)', () => {
    const tags = activeFilterTags(sample(), options);
    expect(tags.map((tag) => tag.label)).toEqual([
      'Adulte',
      'Grand',
      'Royal Canin',
      'Size Health Nutrition',
      'Sans céréales',
      'Protéines : 25 à 30 %',
      'Matières grasses : 15,5 % au plus',
      'Prix au kilo : 8,5 € au plus',
    ]);
    // Removing a tag keeps the other filters.
    expect(filterParams(tags[0].filters)).not.toContainEqual(['stade', '2']);
    expect(filterParams(tags[0].filters)).toContainEqual(['gabarit', '4']);
    // Removing a brand also removes its product line.
    expect(tags[2].filters).toMatchObject({ brand: [], productLine: [] });
  });
});

describe('Exclusions (US-03)', () => {
  const excludedOptions = {
    ...options,
    excludeIngredient: [{ id: 8, name: 'Poulet' }],
    excludeAdditive: [{ id: 3, name: 'Fer', euCode: '3b103' }],
  };

  it('reads and writes the exclusions of the address, and gives them to the API', () => {
    const filters = readFilters({
      'sans-ingredient': ['8', '41'],
      'sans-additif': '3',
      'sans-groupe': ['colorants', 'sucres'],
    });
    expect(filters).toMatchObject({ excludeIngredient: [8, 41], excludeAdditive: [3], excludeGroup: ['colorants'] });
    expect(filterParams(filters)).toEqual([
      ['sans-groupe', 'colorants'],
      ['sans-ingredient', '8'],
      ['sans-ingredient', '41'],
      ['sans-additif', '3'],
    ]);
    expect(filtersToApi(filters)).toEqual([
      ['excludeIngredients', '8,41'],
      ['excludeAdditives', '3'],
      ['excludeFunctionalGroups', 'colorants'],
    ]);
    expect(exclusionCount(filters)).toBe(4);
    expect(activeFilterCount(filters)).toBe(4);
  });

  it('adds and removes an exclusion, and names the excluded items', () => {
    const filters = toggleExclusion(emptyFilters(), 'excludeIngredient', 8, true);
    expect(filters.excludeIngredient).toEqual([8]);
    expect(toggleExclusion(filters, 'excludeIngredient', 8, true).excludeIngredient).toEqual([8]);
    expect(toggleExclusion(filters, 'excludeIngredient', 8, false).excludeIngredient).toEqual([]);
    expect(exclusionName({ name: 'Fer', euCode: '3b103' })).toBe('Fer (3b103)');
    expect(exclusionName({ name: 'Poulet' })).toBe('Poulet');
  });

  it('shows each exclusion as a removable tag', () => {
    const filters = readFilters({ 'sans-ingredient': '8', 'sans-additif': '3', 'sans-groupe': 'conservateurs' });
    const tags = activeFilterTags(filters, excludedOptions);
    expect(tags.map((tag) => tag.label)).toEqual(['Sans conservateurs', 'Sans Poulet', 'Sans Fer (3b103)']);
    expect(tags[1].filters.excludeIngredient).toEqual([]);
    expect(tags[1].filters.excludeAdditive).toEqual([3]);
  });
});
