/**
 * HTTP entry points of the price records (`/api/admin/price-records`, US-19).
 */
export class PriceRecordController {
  /** @type {import('../services/PriceRecordService.js').PriceRecordService} */
  #priceRecordService;

  /**
   * @param {object} deps
   * @param {import('../services/PriceRecordService.js').PriceRecordService} deps.priceRecordService
   */
  constructor({ priceRecordService }) {
    this.#priceRecordService = priceRecordService;
  }

  /** `GET /api/admin/price-records?product=12` or `?outdated=true`. */
  list = async (req, res) => {
    const { items, meta } = await this.#priceRecordService.list(req.validated.query);
    res.json({ data: items, meta });
  };

  /** `POST /api/admin/price-records`: 201 with the record and its price per kg. */
  create = async (req, res) => {
    const record = await this.#priceRecordService.create(req.validated.body);
    res.status(201).location(`/api/admin/price-records/${record.id}`).json({ data: record });
  };

  /** `DELETE /api/admin/price-records/{id}`: 204. */
  remove = async (req, res) => {
    await this.#priceRecordService.delete(req.validated.params.id);
    res.status(204).end();
  };
}
