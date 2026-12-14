/**
 * HTTP entry points of the comparisons saved by the member logged in (`/api/me/comparisons`, US-12).
 */
export class ComparisonController {
  /** @type {import('../services/ComparisonService.js').ComparisonService} */
  #comparisonService;

  /**
   * @param {object} deps
   * @param {import('../services/ComparisonService.js').ComparisonService} deps.comparisonService
   */
  constructor({ comparisonService }) {
    this.#comparisonService = comparisonService;
  }

  /** `POST /api/me/comparisons`: saves a comparison under a name. */
  create = async (req, res) => {
    const comparison = await this.#comparisonService.create(req.session.user.id, req.validated.body);
    res.status(201).json({ data: comparison });
  };
}
