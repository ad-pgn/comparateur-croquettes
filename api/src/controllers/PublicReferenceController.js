/**
 * HTTP entry points of the choices of the filters (US-02): `/api/brands`, `/api/product-lines`, `/api/life-stages`,
 * `/api/body-sizes`, `/api/specific-needs` and `/api/constituents`. Whole lists: they stay short.
 */
export class PublicReferenceController {
  /** @type {import('../services/PublicReferenceService.js').PublicReferenceService} */
  #publicReferenceService;

  /**
   * @param {object} deps
   * @param {import('../services/PublicReferenceService.js').PublicReferenceService} deps.publicReferenceService
   */
  constructor({ publicReferenceService }) {
    this.#publicReferenceService = publicReferenceService;
  }

  /** `GET /api/brands`. */
  brands = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.brands() });
  };

  /** `GET /api/product-lines?brand=3,7`. */
  productLines = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.productLines(req.validated.query) });
  };

  /** `GET /api/life-stages`. */
  lifeStages = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.lifeStages() });
  };

  /** `GET /api/body-sizes`. */
  bodySizes = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.bodySizes() });
  };

  /** `GET /api/specific-needs`. */
  specificNeeds = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.specificNeeds() });
  };

  /** `GET /api/constituents`. */
  constituents = async (req, res) => {
    res.json({ data: await this.#publicReferenceService.constituents() });
  };
}
