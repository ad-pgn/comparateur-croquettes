/**
 * Choices of the filters of the public site (US-02): brands and product lines of published products, life stages,
 * sizes, specific needs and constituents.
 */
export class PublicReferenceService {
  /** @type {import('../repositories/PublicReferenceRepository.js').PublicReferenceRepository} */
  #references;

  /**
   * @param {object} deps
   * @param {import('../repositories/PublicReferenceRepository.js').PublicReferenceRepository} deps.publicReferenceRepository
   */
  constructor({ publicReferenceRepository }) {
    this.#references = publicReferenceRepository;
  }

  /** Brands having published products. */
  brands() {
    return this.#references.brands();
  }

  /**
   * Product lines having published products, of some brands only when asked.
   *
   * @param {{ brand?: number[] }} query
   */
  productLines({ brand }) {
    return this.#references.productLines(brand);
  }

  /** Life stages, in their natural order. */
  lifeStages() {
    return this.#references.lifeStages();
  }

  /** Sizes, from the smallest. */
  bodySizes() {
    return this.#references.bodySizes();
  }

  /** Specific needs, by name. */
  specificNeeds() {
    return this.#references.specificNeeds();
  }

  /**
   * Ingredients of published products, for the exclusion filter (US-03).
   *
   * @param {{ q?: string, ids?: number[] }} query
   */
  ingredients(query) {
    return this.#references.ingredients(query);
  }

  /**
   * Additives of published products, for the exclusion filter (US-03).
   *
   * @param {{ q?: string, ids?: number[] }} query
   */
  additives(query) {
    return this.#references.additives(query);
  }

  /** Analytical constituents, in their display order. */
  constituents() {
    return this.#references.constituents();
  }
}
