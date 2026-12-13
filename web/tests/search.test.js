import { describe, expect, it } from 'vitest';
import { bestPriceSource, cardTags, readSearchParams, resultsLabel, searchHref } from '../src/lib/search.js';

describe('Address of the results page (US-01, US-04)', () => {
  it('turns the French address into the parameters of the API', () => {
    expect(readSearchParams({ q: ' royal canin ', tri: 'prix', page: '2', stade: '2' })).toMatchObject({
      q: 'royal canin',
      tri: 'prix',
      page: 2,
      filters: { lifeStage: [2] },
      error: null,
      apiQuery: [
        ['q', 'royal canin'],
        ['lifeStage', '2'],
        ['sort', 'pricePerKg'],
        ['page', '2'],
      ],
    });
    expect(readSearchParams({ tri: 'proteines' }).apiQuery).toEqual([
      ['sort', '-protein'],
      ['page', '1'],
    ]);
    expect(readSearchParams({ tri: 'prix-decroissant' }).apiQuery).toContainEqual(['sort', '-pricePerKg']);
  });

  it('falls back to the defaults for unknown values, so a typed address never fails', () => {
    expect(readSearchParams({ tri: 'prix-au-hasard', page: '-3' })).toMatchObject({
      tri: 'nom',
      page: 1,
      apiQuery: [
        ['sort', 'name'],
        ['page', '1'],
      ],
    });
    expect(readSearchParams({ page: '2.5', q: ['maxi', 'puppy'] })).toMatchObject({ q: 'maxi', page: 1 });
    expect(readSearchParams({ q: 'x'.repeat(150) }).q).toHaveLength(100);
  });

  it('does not call the API for a search of 1 character (US-01)', () => {
    expect(readSearchParams({ q: 'a' })).toMatchObject({
      q: 'a',
      tri: 'nom',
      page: 1,
      error: 'Saisissez au moins 2 caractères.',
      apiQuery: null,
    });
    expect(readSearchParams({ q: '   ' }).apiQuery).toEqual([
      ['sort', 'name'],
      ['page', '1'],
    ]);
  });

  it('writes short addresses, and goes back to page 1 for another sort', () => {
    const current = { q: 'maxi', tri: 'prix', page: 3 };
    expect(searchHref(current, { page: 4 })).toBe('/croquettes?q=maxi&tri=prix&page=4');
    expect(searchHref(current, { tri: 'nom' })).toBe('/croquettes?q=maxi');
    expect(searchHref({ q: '', tri: 'nom', page: 1 }, { page: 1 })).toBe('/croquettes');
    expect(searchHref({ q: 'bœuf & riz', tri: 'nom', page: 1 }, { page: 2 })).toBe(
      '/croquettes?q=b%C5%93uf+%26+riz&page=2',
    );
  });
});

describe('Result cards (E2)', () => {
  it('announces the number of results', () => {
    expect(resultsLabel(0)).toBe('Aucun résultat');
    expect(resultsLabel(1)).toBe('1 résultat');
    expect(resultsLabel(24)).toBe('24 résultats');
  });

  it('shows the targets, with one tag for a product suited to every size', () => {
    expect(cardTags({ lifeStages: ['Adulte'], bodySizes: ['Grand', 'Géant'] })).toEqual(['Adulte', 'Grand', 'Géant']);
    expect(cardTags({ lifeStages: ['Senior'], bodySizes: ['Très petit', 'Petit', 'Moyen', 'Grand', 'Géant'] })).toEqual(
      ['Senior', 'Toutes tailles'],
    );
  });

  it('gives the seller and the date of the price shown', () => {
    expect(bestPriceSource({ seller: { name: 'Zooplus' }, recordedOn: '2026-10-17' })).toBe(
      'Zooplus · relevé le 17/10/2026',
    );
  });
});
