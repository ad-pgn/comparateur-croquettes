import { NotFoundError } from '../errors/AppError.js';

/**
 * Favourites of a member (US-11, RG-16). The member is always the one of the session: the routes give no member id,
 * so nobody can read or change the favourites of someone else.
 */
export class FavoriteService {
  /** @type {import('../repositories/FavoriteRepository.js').FavoriteRepository} */
  #favorites;

  /** @type {Pick<import('./PublicProductService.js').PublicProductService, 'cards'>} */
  #products;

  /**
   * @param {object} deps
   * @param {import('../repositories/FavoriteRepository.js').FavoriteRepository} deps.favoriteRepository
   * @param {Pick<import('./PublicProductService.js').PublicProductService, 'cards'>} deps.publicProductService
   */
  constructor({ favoriteRepository, publicProductService }) {
    this.#favorites = favoriteRepository;
    this.#products = publicProductService;
  }

  /**
   * Favourites of the member, the most recently added first. A published product comes as a result card (with its
   * lowest price per kg); a product archived since then stays listed with `withdrawn: true`, without price (RG-11).
   *
   * @param {number} userAccountId
   */
  async list(userAccountId) {
    const favorites = await this.#favorites.listOf(userAccountId);
    const published = favorites.filter((favorite) => favorite.product.status === 'published');
    const cards = new Map(
      (await this.#products.cards(published.map((favorite) => favorite.productId))).map((card) => [card.id, card]),
    );
    return favorites.map(({ productId, addedAt, product }) => {
      const card = cards.get(productId);
      if (card) {
        return { ...card, withdrawn: false, addedAt: addedAt.toISOString() };
      }
      return {
        id: product.id,
        slug: product.slug,
        name: product.name,
        brand: product.productLine.brand,
        productLine: { name: product.productLine.name, slug: product.productLine.slug },
        withdrawn: true,
        bestPrice: null,
        addedAt: addedAt.toISOString(),
      };
    });
  }

  /**
   * Adds a published product to the favourites. Adding it twice changes nothing (RG-16).
   *
   * @param {number} userAccountId
   * @param {number} productId
   * @throws {NotFoundError} Unknown or unpublished product.
   */
  async add(userAccountId, productId) {
    if (!(await this.#favorites.isPublished(productId))) {
      throw new NotFoundError('This product does not exist or is not published.');
    }
    await this.#favorites.add(userAccountId, productId);
  }

  /**
   * Removes a product from the favourites; a product that is not there is not an error.
   *
   * @param {number} userAccountId
   * @param {number} productId
   */
  async remove(userAccountId, productId) {
    await this.#favorites.remove(userAccountId, productId);
  }
}
