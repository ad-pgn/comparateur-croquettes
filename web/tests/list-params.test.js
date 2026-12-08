import { describe, expect, it } from 'vitest';
import { columnSortState, listHref, nextSort, paginationItems } from '../src/lib/list-params.js';

describe('columnSortState', () => {
  it('tells whether the list is sorted by this column, and in which order', () => {
    expect(columnSortState('name', 'name')).toBe('ascending');
    expect(columnSortState('-name', 'name')).toBe('descending');
    expect(columnSortState('-updatedAt', 'name')).toBe('none');
  });
});

describe('nextSort', () => {
  it('sorts in ascending order first, then reverses the order', () => {
    expect(nextSort('-updatedAt', 'name')).toBe('name');
    expect(nextSort('name', 'name')).toBe('-name');
    expect(nextSort('-name', 'name')).toBe('name');
  });
});

describe('paginationItems', () => {
  it('shows every page when there are few', () => {
    expect(paginationItems(1, 1)).toEqual([1]);
    expect(paginationItems(1, 3)).toEqual([1, 2, 3]);
    expect(paginationItems(3, 5)).toEqual([1, 2, 3, 4, 5]);
  });

  it('keeps the first, last and neighbouring pages, with gaps', () => {
    expect(paginationItems(6, 12)).toEqual([1, null, 5, 6, 7, null, 12]);
    expect(paginationItems(1, 12)).toEqual([1, 2, null, 12]);
    expect(paginationItems(12, 12)).toEqual([1, null, 11, 12]);
  });

  it('shows a single missing page instead of a gap', () => {
    expect(paginationItems(4, 12)).toEqual([1, 2, 3, 4, 5, null, 12]);
  });

  it('gives nothing for an empty list', () => {
    expect(paginationItems(1, 0)).toEqual([]);
  });
});

describe('listHref', () => {
  const path = '/back-office/produits';

  it('changes the page and keeps the other parameters', () => {
    expect(listHref(path, { sort: '-name', status: 'draft' }, { page: 2 })).toBe(
      `${path}?sort=-name&status=draft&page=2`,
    );
  });

  it('goes back to page 1 when the sort or a filter changes', () => {
    expect(listHref(path, { page: '3', status: 'draft' }, { sort: '-name' })).toBe(`${path}?status=draft&sort=-name`);
    expect(listHref(path, { page: '3' }, { status: 'published' })).toBe(`${path}?status=published`);
  });

  it('leaves out empty and default values', () => {
    expect(listHref(path, { page: '2', q: 'adulte' }, { page: 1 })).toBe(`${path}?q=adulte`);
    expect(listHref(path, { sort: '-name' }, { sort: 'name' })).toBe(path);
    expect(listHref(path, { q: 'adulte' }, { q: '' })).toBe(path);
    expect(listHref(path, {}, { sort: 'updatedAt' }, { page: 1, sort: '-updatedAt' })).toBe(`${path}?sort=updatedAt`);
  });

  it('encodes the values', () => {
    expect(listHref(path, {}, { q: 'chien & chat' })).toBe(`${path}?q=chien+%26+chat`);
  });
});
