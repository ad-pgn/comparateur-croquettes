/**
 * HTTP entry points of the imports from Open Pet Food Facts (`/api/admin/imports`, US-20).
 * The product completed from an import is saved with `POST /api/admin/products` and its `importId`.
 */
export class ImportController {
  /** @type {import('../services/ImportService.js').ImportService} */
  #importService;

  /**
   * @param {object} deps
   * @param {import('../services/ImportService.js').ImportService} deps.importService
   */
  constructor({ importService }) {
    this.#importService = importService;
  }

  /** `POST /api/admin/imports`: 201 with the stored import and the proposal for the product form. */
  create = async (req, res) => {
    const result = await this.#importService.fetch(req.validated.body.barcode);
    res.status(201).location(`/api/admin/imports/${result.id}`).json({ data: result });
  };

  /** `GET /api/admin/imports/{id}`: the import, with the proposal made again from the stored response. */
  get = async (req, res) => {
    res.json({ data: await this.#importService.get(req.validated.params.id) });
  };

  /** `PATCH /api/admin/imports/{id}` with `{ "status": "rejected" }`: the administrator discards the import. */
  reject = async (req, res) => {
    res.json({ data: await this.#importService.reject(req.validated.params.id) });
  };
}
