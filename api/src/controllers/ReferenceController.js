/**
 * HTTP entry points of the reference lists (`/api/admin/{reference}`, US-18). Each method receives the name of the
 * reference and returns the Express handler of its route.
 */
export class ReferenceController {
  /** @type {import('../services/ReferenceService.js').ReferenceService} */
  #referenceService;

  /**
   * @param {object} deps
   * @param {import('../services/ReferenceService.js').ReferenceService} deps.referenceService
   */
  constructor({ referenceService }) {
    this.#referenceService = referenceService;
  }

  /**
   * `GET /api/admin/{reference}`: one page of the list.
   *
   * @param {string} reference
   * @returns {import('express').RequestHandler}
   */
  list = (reference) => async (req, res) => {
    const { items, meta } = await this.#referenceService.list(reference, req.validated.query);
    res.json({ data: items, meta });
  };

  /**
   * `POST /api/admin/{reference}`: 201 with the created item and its address.
   *
   * @param {string} reference
   * @returns {import('express').RequestHandler}
   */
  create = (reference) => async (req, res) => {
    const item = await this.#referenceService.create(reference, req.validated.body);
    res.status(201).location(`/api/admin/${reference}/${item.id}`).json({ data: item });
  };

  /**
   * `PATCH /api/admin/{reference}/{id}`: 200 with the updated item.
   *
   * @param {string} reference
   * @returns {import('express').RequestHandler}
   */
  update = (reference) => async (req, res) => {
    const item = await this.#referenceService.update(reference, req.validated.params.id, req.validated.body);
    res.json({ data: item });
  };

  /**
   * `DELETE /api/admin/{reference}/{id}`: 204.
   *
   * @param {string} reference
   * @returns {import('express').RequestHandler}
   */
  remove = (reference) => async (req, res) => {
    await this.#referenceService.delete(reference, req.validated.params.id);
    res.status(204).end();
  };
}
