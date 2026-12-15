import { describe, expect, it } from 'vitest';
import { readSearchParams } from '../src/lib/search.js';
import {
  canSaveSearch,
  savedSearchHref,
  savedSearchMeta,
  savedSearchNameError,
  savedSearchSummary,
  searchCriteria,
} from '../src/lib/saved-search.js';

/** State of the results page for an address. */
const pageOf = (params) => readSearchParams(params);

describe('Saving the search shown (US-C1)', () => {
  it('can be saved with a text, a filter or an exclusion, not with a sort alone', () => {
    expect(canSaveSearch(pageOf({ q: 'saumon' }))).toBe(true);
    expect(canSaveSearch(pageOf({ stade: '2' }))).toBe(true);
    expect(canSaveSearch(pageOf({ 'sans-ingredient': '14' }))).toBe(true);
    expect(canSaveSearch(pageOf({ tri: 'prix' }))).toBe(false);
    expect(canSaveSearch(pageOf({}))).toBe(false);
  });

  it('sends the criteria of the API, without the page, and the sort only when it is not the default one', () => {
    const page = pageOf({
      q: 'saumon',
      stade: ['2', '3'],
      'sans-cereales': '1',
      'sans-ingredient': '14',
      'sans-groupe': 'colorants',
      'proteines-min': '25',
      'cendres-max': '8,5',
      'prix-max': '12',
      tri: 'prix',
      page: '3',
    });

    expect(searchCriteria(page)).toEqual({
      q: 'saumon',
      lifeStage: '2,3',
      grainFree: 'true',
      excludeIngredients: '14',
      excludeFunctionalGroups: 'colorants',
      range: ['protein:25:', 'ash::8.5'],
      maxPricePerKg: '12',
      sort: 'pricePerKg',
    });
    expect(searchCriteria(pageOf({ marque: '3' }))).toEqual({ brand: '3' });
  });

  it('checks the name before sending: required, 100 characters at most', () => {
    expect(savedSearchNameError('   ')).toBe('Indiquez un nom pour retrouver cette recherche.');
    expect(savedSearchNameError('x'.repeat(101))).toBe('Indiquez un nom de 100 caractères au plus.');
    expect(savedSearchNameError(' Pour Filou ')).toBeNull();
  });
});

describe('Saved searches of the member area (US-C1)', () => {
  it('runs a search again with the same criteria, on its first page', () => {
    const page = pageOf({
      q: 'saumon',
      stade: ['2', '3'],
      'sans-groupe': ['colorants', 'conservateurs'],
      'proteines-min': '25',
      'proteines-max': '30',
      'prix-max': '12',
      tri: 'proteines',
      page: '3',
    });

    const href = savedSearchHref(searchCriteria(page));

    expect(href).toBe(
      '/croquettes?q=saumon&stade=2&stade=3&sans-groupe=colorants&sans-groupe=conservateurs' +
        '&proteines-min=25&proteines-max=30&prix-max=12&tri=proteines',
    );
    // The address gives back the same search.
    const again = Object.fromEntries(
      [...new URLSearchParams(href.split('?')[1]).keys()].map((key) => [
        key,
        new URLSearchParams(href.split('?')[1]).getAll(key),
      ]),
    );
    expect(pageOf(again)).toMatchObject({ q: page.q, tri: page.tri, filters: page.filters, page: 1 });
  });

  it('leaves out, without error, a value that the site no longer knows', () => {
    expect(savedSearchHref({ brand: '3', sort: 'random', range: ['moisture::10', 'protein:x:'], colour: 'red' })).toBe(
      '/croquettes?marque=3',
    );
  });

  it('sums up the criteria: text, filters, exclusions and sort', () => {
    expect(
      savedSearchSummary({
        q: 'saumon',
        lifeStage: '2,3',
        range: ['protein:25:30'],
        excludeIngredients: '14',
        sort: 'pricePerKg',
      }),
    ).toBe('Texte « saumon », 3 filtres, 1 exclusion, tri : prix au kilo croissant');
    expect(savedSearchSummary({ excludeFunctionalGroups: 'colorants,conservateurs', grainFree: 'true' })).toBe(
      '1 filtre, 2 exclusions',
    );
    expect(savedSearchSummary({ brand: '3' })).toBe('1 filtre');
  });

  it('shows the date of the saving, in France', () => {
    expect(savedSearchMeta({ createdAt: '2026-12-14T23:30:00.000Z' })).toBe('Enregistrée le 15/12/2026');
  });
});
