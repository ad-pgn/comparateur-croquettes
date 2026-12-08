/**
 * HTTP entry points of the brands and product lines (`/api/admin/brands`, `/api/admin/product-lines`, US-16).
 */
export class BrandController {
  /** @type {import('../services/BrandService.js').BrandService} */
  #brandService;

  /**
   * @param {object} deps
   * @param {import('../services/BrandService.js').BrandService} deps.brandService
   */
  constructor({ brandService }) {
    this.#brandService = brandService;
  }

  /** @type {import('express').RequestHandler} */
  listBrands = async (req, res) => {
    const { items, meta } = await this.#brandService.listBrands(req.validated.query);
    res.json({ data: items, meta });
  };

  /** @type {import('express').RequestHandler} */
  getBrand = async (req, res) => {
    res.json({ data: await this.#brandService.getBrand(req.validated.params.id) });
  };

  /** @type {import('express').RequestHandler} */
  createBrand = async (req, res) => {
    const brand = await this.#brandService.createBrand(req.validated.body);
    res.status(201).location(`/api/admin/brands/${brand.id}`).json({ data: brand });
  };

  /** @type {import('express').RequestHandler} */
  updateBrand = async (req, res) => {
    res.json({ data: await this.#brandService.updateBrand(req.validated.params.id, req.validated.body) });
  };

  /** @type {import('express').RequestHandler} */
  deleteBrand = async (req, res) => {
    await this.#brandService.deleteBrand(req.validated.params.id);
    res.status(204).end();
  };

  /** @type {import('express').RequestHandler} */
  listProductLines = async (req, res) => {
    const { items, meta } = await this.#brandService.listProductLines(req.validated.query);
    res.json({ data: items, meta });
  };

  /** @type {import('express').RequestHandler} */
  createProductLine = async (req, res) => {
    const line = await this.#brandService.createProductLine(req.validated.body);
    res.status(201).location(`/api/admin/product-lines/${line.id}`).json({ data: line });
  };

  /** @type {import('express').RequestHandler} */
  updateProductLine = async (req, res) => {
    res.json({ data: await this.#brandService.updateProductLine(req.validated.params.id, req.validated.body) });
  };

  /** @type {import('express').RequestHandler} */
  deleteProductLine = async (req, res) => {
    await this.#brandService.deleteProductLine(req.validated.params.id);
    res.status(204).end();
  };
}
