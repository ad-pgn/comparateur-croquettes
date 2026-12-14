import { Router } from 'express';
import { requireRole } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import { idParams } from '../validation/fields.js';
import { noQuerySchema } from '../validation/public.js';
import { comparisonCreateSchema, favoriteParams } from '../validation/members.js';

/**
 * Builds the router mounted on `/api/me`: the member area (milestone M7).
 *
 * The role is checked once, before every route: 401 without session, 403 for an administrator (an administrator
 * account is not a member account). The member is always the one of the session: no route takes a member id.
 *
 * @param {object} controllers
 * @param {import('../controllers/FavoriteController.js').FavoriteController} controllers.favoriteController
 * @param {import('../controllers/ComparisonController.js').ComparisonController} controllers.comparisonController
 * @returns {import('express').Router}
 */
export function createMemberRouter({ favoriteController, comparisonController }) {
  const router = Router();

  router.use(requireRole('member'));

  // Favourites (US-11).
  router.get('/favorites', validate({ query: noQuerySchema }), favoriteController.list);
  router.put('/favorites/:productId', validate({ params: favoriteParams }), favoriteController.add);
  router.delete('/favorites/:productId', validate({ params: favoriteParams }), favoriteController.remove);

  // Saved comparisons (US-12, US-13).
  router.get('/comparisons', validate({ query: noQuerySchema }), comparisonController.list);
  router.post('/comparisons', validate({ body: comparisonCreateSchema }), comparisonController.create);
  router.delete('/comparisons/:id', validate({ params: idParams }), comparisonController.remove);

  return router;
}
