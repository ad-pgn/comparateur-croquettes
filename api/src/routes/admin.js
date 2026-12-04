import { Router } from 'express';
import { requireRole } from '../middlewares/requireAuth.js';

/**
 * Builds the router mounted on `/api/admin`: the back office (US-15).
 *
 * The role is checked once, before every route of this router: a back-office route added later cannot forget the
 * check. Unknown addresses under `/api/admin` also answer 401 or 403 before 404, so a visitor or a member cannot
 * discover which back-office routes exist.
 *
 * @returns {import('express').Router}
 */
export function createAdminRouter() {
  const router = Router();

  router.use(requireRole('admin'));

  // The catalogue management routes are added here with US-16 to US-21 (docs/api-contract.md, "Back office").

  return router;
}
