import { ConflictError } from '../../src/errors/AppError.js';
import { pageMeta } from '../../src/repositories/pagination.js';

/**
 * In-memory stand-in for ReferenceRepository, for the unit tests: items are given with their `productCount`.
 */
export class FakeReferenceRepository {
  /** @type {Map<string, object[]>} */
  items = new Map();

  #nextId = 100;

  /**
   * @param {Record<string, object[]>} [initial] Items of each reference.
   */
  constructor(initial = {}) {
    for (const [reference, items] of Object.entries(initial)) {
      this.items.set(
        reference,
        items.map((item) => ({ productCount: 0, ...item })),
      );
    }
  }

  /** Items of a reference (empty list for a new reference). */
  #of(reference) {
    if (!this.items.has(reference)) {
      this.items.set(reference, []);
    }
    return this.items.get(reference);
  }

  /** Same contract as ReferenceRepository#list (search on the name only). */
  async list(reference, query) {
    const items = this.#of(reference).filter((item) => !query.q || item.name.includes(query.q));
    const start = (query.page - 1) * query.pageSize;
    return { items: items.slice(start, start + query.pageSize), meta: pageMeta(query, items.length) };
  }

  /** Same contract as ReferenceRepository#findById. */
  async findById(reference, id) {
    return this.#of(reference).find((item) => item.id === id) ?? null;
  }

  /** Same contract as ReferenceRepository#create: a repeated name gives 409. */
  async create(reference, values) {
    if (this.#of(reference).some((item) => item.name === values.name)) {
      throw new ConflictError('An item with this value already exists.', 'ALREADY_EXISTS', [
        { field: 'name', message: 'Already used.' },
      ]);
    }
    const item = { id: this.#nextId++, ...values, productCount: 0 };
    this.#of(reference).push(item);
    return item;
  }

  /** Same contract as ReferenceRepository#update. */
  async update(reference, id, values) {
    const item = await this.findById(reference, id);
    Object.assign(item, values);
    return item;
  }

  /** Same contract as ReferenceRepository#usage. */
  usage(reference) {
    return reference === 'sellers'
      ? { field: 'priceRecordCount', singular: 'price record', plural: 'price records' }
      : { field: 'productCount', singular: 'product', plural: 'products' };
  }

  /** Same contract as ReferenceRepository#delete. */
  async delete(reference, id) {
    const items = this.#of(reference);
    const index = items.findIndex((item) => item.id === id);
    if (index === -1) {
      return false;
    }
    items.splice(index, 1);
    return true;
  }
}
