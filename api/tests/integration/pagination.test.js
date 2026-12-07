import { Op } from 'sequelize';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { findPage } from '../../src/repositories/pagination.js';
import { openDatabases } from './databases.js';

const databases = openDatabases();
const { Ingredient } = databases.models;
const prefix = `zz-pagination-${Date.now()}-`;
const where = { name: { [Op.startsWith]: prefix } };
const sortColumns = { name: 'name' };

// 25 ingredients created in a shuffled order, so that the id order differs from the name order.
const names = Array.from({ length: 25 }, (_, index) => `${prefix}${String(index + 1).padStart(2, '0')}`);

beforeAll(async () => {
  const shuffled = names.map((name, index) => ({ name, rank: (index * 7) % 25 })).sort((a, b) => a.rank - b.rank);
  for (const { name } of shuffled) {
    await Ingredient.create({ name });
  }
});

afterAll(async () => {
  await Ingredient.destroy({ where });
  await databases.close();
});

describe('findPage with the MySQL database', () => {
  it('reads the pages in name order, with exact metadata', async () => {
    const first = await findPage(Ingredient, { page: 1, pageSize: 10, sort: 'name' }, { sortColumns, where });
    const last = await findPage(Ingredient, { page: 3, pageSize: 10, sort: 'name' }, { sortColumns, where });

    expect(first.items.map((item) => item.name)).toEqual(names.slice(0, 10));
    expect(first.meta).toEqual({ page: 1, pageSize: 10, totalItems: 25, totalPages: 3 });
    expect(last.items.map((item) => item.name)).toEqual(names.slice(20));
  });

  it('sorts in descending order with a leading minus', async () => {
    const page = await findPage(Ingredient, { page: 1, pageSize: 3, sort: '-name' }, { sortColumns, where });

    expect(page.items.map((item) => item.name)).toEqual(names.slice(-3).reverse());
  });

  it('returns an empty list after the last page, with the real totals', async () => {
    const page = await findPage(Ingredient, { page: 4, pageSize: 10, sort: 'name' }, { sortColumns, where });

    expect(page.items).toEqual([]);
    expect(page.meta).toEqual({ page: 4, pageSize: 10, totalItems: 25, totalPages: 3 });
  });

  it('gives 0 items and 0 pages when nothing matches the filters', async () => {
    const page = await findPage(
      Ingredient,
      { page: 1, pageSize: 20, sort: 'name' },
      { sortColumns, where: { name: `${prefix}inexistant` } },
    );

    expect(page).toEqual({ items: [], meta: { page: 1, pageSize: 20, totalItems: 0, totalPages: 0 } });
  });
});
