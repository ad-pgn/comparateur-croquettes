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

  /** `GET /api/products`: one page of the published products matching the search, in the order asked (US-01, US-04). */
  search = async (req, res) => {
    const { items, meta } = await this.#publicProductService.search(req.validated.query);
    res.json({ data: items, meta });
  };

  /** `GET /api/products/compare?ids=12,15`: 2 to 4 published products side by side, with their marks (US-07). */
  compare = async (req, res) => {
    res.json({ data: await this.#publicProductService.compare(req.validated.query.ids) });
  };

  /** `GET /api/products/{slug}`: a published product, with its current prices (US-05). */
  get = async (req, res) => {
    res.json({ data: await this.#publicProductService.get(req.params.slug) });
  };
}
