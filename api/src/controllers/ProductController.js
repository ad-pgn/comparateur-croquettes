/**
 * HTTP entry points of the complete products of the back office (`/api/admin/products`, US-17).
 */
export class ProductController {
  /** @type {import('../services/ProductService.js').ProductService} */
  #productService;

  /** @type {import('../services/ImportService.js').ImportService | undefined} */
  #importService;

  /**
   * @param {object} deps
   * @param {import('../services/ProductService.js').ProductService} deps.productService
   * @param {import('../services/ImportService.js').ImportService} [deps.importService] Product completed from an
   *   import (US-20).
   */
  constructor({ productService, importService }) {
    this.#productService = productService;
    this.#importService = importService;
  }

  /** `GET /api/admin/products`: one page of the products, whatever their status. */
  list = async (req, res) => {
    const { items, meta } = await this.#productService.list(req.validated.query);
    res.json({ data: items, meta });
  };

  /** `GET /api/admin/products/form-options`: choices of the product form. */
  formOptions = async (req, res) => {
    res.json({ data: await this.#productService.formOptions() });
  };

  /** `GET /api/admin/products/{id}`: the complete product, with its `version`. */
  get = async (req, res) => {
    res.json({ data: await this.#productService.get(req.validated.params.id) });
  };

  /**
   * `POST /api/admin/products`: 201 with the complete product, created as a draft. With an `importId`, the product
   * comes from Open Pet Food Facts: it is created unverified and the import is linked to it (RG-19).
   */
  create = async (req, res) => {
    const { importId, ...values } = req.validated.body;
    const product = importId
      ? await this.#importService.createProduct({ importId, ...values })
      : await this.#productService.create(values);
    res.status(201).location(`/api/admin/products/${product.id}`).json({ data: product });
  };

  /** `PUT /api/admin/products/{id}`: the complete product replaces the stored one (RG-18). */
  replace = async (req, res) => {
    res.json({ data: await this.#productService.replace(req.validated.params.id, req.validated.body) });
  };

  /** `PATCH /api/admin/products/{id}/status`: publish, unpublish or archive (US-21). */
  changeStatus = async (req, res) => {
    const product = await this.#productService.changeStatus(req.validated.params.id, req.validated.body.status);
    res.json({ data: product });
  };

  /** `DELETE /api/admin/products/{id}`: 204. */
  remove = async (req, res) => {
    await this.#productService.delete(req.validated.params.id);
    res.status(204).end();
  };
}
