/**
 * HTTP entry points of the public product pages (`/api/products`, milestone M5).
 */
export class PublicProductController {
  /** @type {import('../services/PublicProductService.js').PublicProductService} */
  #publicProductService;

  /**
   * @param {object} deps
   * @param {import('../services/PublicProductService.js').PublicProductService} deps.publicProductService
   */
  constructor({ publicProductService }) {
    this.#publicProductService = publicProductService;
  }

  /** `GET /api/products/{slug}`: a published product, with its current prices (US-05). */
  get = async (req, res) => {
    res.json({ data: await this.#publicProductService.get(req.params.slug) });
  };
}
