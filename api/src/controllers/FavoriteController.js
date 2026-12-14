/**
 * HTTP entry points of the favourites of the member logged in (`/api/me/favorites`, US-11).
 */
export class FavoriteController {
  /** @type {import('../services/FavoriteService.js').FavoriteService} */
  #favoriteService;

  /**
   * @param {object} deps
   * @param {import('../services/FavoriteService.js').FavoriteService} deps.favoriteService
   */
  constructor({ favoriteService }) {
    this.#favoriteService = favoriteService;
  }

  /** `GET /api/me/favorites`: the favourites of the member. */
  list = async (req, res) => {
    res.json({ data: await this.#favoriteService.list(req.session.user.id) });
  };

  /** `PUT /api/me/favorites/{productId}`: adds a favourite (idempotent). */
  add = async (req, res) => {
    await this.#favoriteService.add(req.session.user.id, req.validated.params.productId);
    res.status(204).end();
  };

  /** `DELETE /api/me/favorites/{productId}`: removes a favourite. */
  remove = async (req, res) => {
    await this.#favoriteService.remove(req.session.user.id, req.validated.params.productId);
    res.status(204).end();
  };
}
