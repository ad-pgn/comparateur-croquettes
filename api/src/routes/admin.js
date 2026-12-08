import { Router } from 'express';
import { requireRole } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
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
 * @returns {import('express').Router}
 */
export function createAdminRouter({ referenceController }) {
  const router = Router();

  router.use(requireRole('admin'));

  // Reference lists (US-18): the same four routes for each list, with the schemas of that list.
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

  // The catalogue management routes are added here with US-16, US-17, US-19 to US-21 (docs/api-contract.md).

  return router;
}
