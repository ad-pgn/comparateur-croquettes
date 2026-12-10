import { Router } from 'express';
import { requireRole } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import {
  brandCreateSchema,
  brandListSchema,
  brandUpdateSchema,
  productLineCreateSchema,
  productLineListSchema,
  productLineUpdateSchema,
} from '../validation/brands.js';
import { idParams } from '../validation/fields.js';
import {
  importCreateSchema,
  importIdParams,
  importUpdateSchema,
  productCreateRequestSchema,
} from '../validation/imports.js';
import { priceRecordCreateSchema, priceRecordListSchema } from '../validation/prices.js';
import { productListSchema, productStatusSchema, productUpdateSchema } from '../validation/products.js';
import { REFERENCE_NAMES, REFERENCE_SCHEMAS, referenceIdParams } from '../validation/references.js';

/**
 * Builds the router mounted on `/api/admin`: the back office (US-15).
 *
 * The role is checked once, before every route of this router: a back-office route added later cannot forget the
 * check. Unknown addresses under `/api/admin` also answer 401 or 403 before 404, so a visitor or a member cannot
 * discover which back-office routes exist.
 *
 * @param {object} controllers
 * @param {import('../controllers/ReferenceController.js').ReferenceController} controllers.referenceController
 * @param {import('../controllers/BrandController.js').BrandController} controllers.brandController
 * @param {import('../controllers/ProductController.js').ProductController} controllers.productController
 * @param {import('../controllers/PriceRecordController.js').PriceRecordController} controllers.priceRecordController
 * @param {import('../controllers/ImportController.js').ImportController} controllers.importController
 * @returns {import('express').Router}
 */
export function createAdminRouter({
  referenceController,
  brandController,
  productController,
  priceRecordController,
  importController,
}) {
  const router = Router();

  router.use(requireRole('admin'));

  // Brands and product lines (US-16).
  router.get('/brands', validate({ query: brandListSchema }), brandController.listBrands);
  router.post('/brands', validate({ body: brandCreateSchema }), brandController.createBrand);
  router.get('/brands/:id', validate({ params: idParams }), brandController.getBrand);
  router.patch('/brands/:id', validate({ params: idParams, body: brandUpdateSchema }), brandController.updateBrand);
  router.delete('/brands/:id', validate({ params: idParams }), brandController.deleteBrand);
  router.get('/product-lines', validate({ query: productLineListSchema }), brandController.listProductLines);
  router.post('/product-lines', validate({ body: productLineCreateSchema }), brandController.createProductLine);
  router.patch(
    '/product-lines/:id',
    validate({ params: idParams, body: productLineUpdateSchema }),
    brandController.updateProductLine,
  );
  router.delete('/product-lines/:id', validate({ params: idParams }), brandController.deleteProductLine);

  // Reference lists (US-18) and sellers (US-19): the same four routes for each list, with its schemas.
  // An unknown list name matches no route: 404.
  for (const reference of REFERENCE_NAMES) {
    const { listSchema, createSchema, updateSchema } = REFERENCE_SCHEMAS[reference];
    router.get(`/${reference}`, validate({ query: listSchema }), referenceController.list(reference));
    router.post(`/${reference}`, validate({ body: createSchema }), referenceController.create(reference));
    router.patch(
      `/${reference}/:id`,
      validate({ params: referenceIdParams, body: updateSchema }),
      referenceController.update(reference),
    );
    router.delete(`/${reference}/:id`, validate({ params: referenceIdParams }), referenceController.remove(reference));
  }

  // Complete products (US-17). `form-options` comes before `/:id`, which only accepts numbers.
  router.get('/products', validate({ query: productListSchema }), productController.list);
  router.get('/products/form-options', productController.formOptions);
  router.get('/products/:id', validate({ params: idParams }), productController.get);
  // With an `importId`, the product is completed from an import of Open Pet Food Facts (US-20).
  router.post('/products', validate({ body: productCreateRequestSchema }), productController.create);
  router.put('/products/:id', validate({ params: idParams, body: productUpdateSchema }), productController.replace);
  // Status and deletion (US-21).
  router.patch(
    '/products/:id/status',
    validate({ params: idParams, body: productStatusSchema }),
    productController.changeStatus,
  );
  router.delete('/products/:id', validate({ params: idParams }), productController.remove);

  // Price records (US-19). The sellers are managed with the reference lists above.
  router.get('/price-records', validate({ query: priceRecordListSchema }), priceRecordController.list);
  router.post('/price-records', validate({ body: priceRecordCreateSchema }), priceRecordController.create);
  router.delete('/price-records/:id', validate({ params: idParams }), priceRecordController.remove);

  // Imports from Open Pet Food Facts (US-20).
  router.post('/imports', validate({ body: importCreateSchema }), importController.create);
  router.get('/imports/:id', validate({ params: importIdParams }), importController.get);
  router.patch('/imports/:id', validate({ params: importIdParams, body: importUpdateSchema }), importController.reject);

  return router;
}
