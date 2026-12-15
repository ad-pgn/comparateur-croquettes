/**
 * HTTP entry points of the searches saved by the member logged in (`/api/me/searches`, US-C1).
 */
export class SavedSearchController {
  /** @type {import('../services/SavedSearchService.js').SavedSearchService} */
  #savedSearchService;

  /**
   * @param {object} deps
   * @param {import('../services/SavedSearchService.js').SavedSearchService} deps.savedSearchService
   */
  constructor({ savedSearchService }) {
    this.#savedSearchService = savedSearchService;
  }

  /** `POST /api/me/searches`: saves a search under a name. */
  create = async (req, res) => {
    const search = await this.#savedSearchService.create(req.session.user.id, req.validated.body);
    res.status(201).json({ data: search });
  };

  /** `GET /api/me/searches`: the searches of the member. */
  list = async (req, res) => {
    res.json({ data: await this.#savedSearchService.list(req.session.user.id) });
  };

  /** `DELETE /api/me/searches/{id}`: deletes a search of the member. */
  remove = async (req, res) => {
    await this.#savedSearchService.remove(req.session.user.id, req.validated.params.id);
    res.status(204).end();
  };
}
