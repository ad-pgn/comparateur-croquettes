import { Router } from 'express';
import { requireRole } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import { idParams } from '../validation/fields.js';
import { noQuerySchema } from '../validation/public.js';
import {
  accountDeletionSchema,
  comparisonCreateSchema,
  emailChangeSchema,
  favoriteParams,
  passwordChangeSchema,
  savedSearchCreateSchema,
} from '../validation/members.js';

/**
 * Builds the router mounted on `/api/me`: the member area (milestone M7).
 *
 * The role is checked once, before every route: 401 without session, 403 for an administrator (an administrator
 * account is not a member account). The member is always the one of the session: no route takes a member id.
 *
 * @param {object} controllers
 * @param {import('../controllers/FavoriteController.js').FavoriteController} controllers.favoriteController
 * @param {import('../controllers/ComparisonController.js').ComparisonController} controllers.comparisonController
 * @param {import('../controllers/SavedSearchController.js').SavedSearchController} controllers.savedSearchController
 * @param {import('../controllers/AccountController.js').AccountController} controllers.accountController
 * @param {import('../controllers/PersonalDataController.js').PersonalDataController} controllers.personalDataController
 * @param {ReturnType<typeof import('../middlewares/rateLimit.js').createRateLimits>} rateLimits
 * @returns {import('express').Router}
 */
export function createMemberRouter(
  { favoriteController, comparisonController, savedSearchController, accountController, personalDataController },
  rateLimits,
) {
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

  // Saved searches (US-C1).
  router.get('/searches', validate({ query: noQuerySchema }), savedSearchController.list);
  router.post('/searches', validate({ body: savedSearchCreateSchema }), savedSearchController.create);
  router.delete('/searches/:id', validate({ params: idParams }), savedSearchController.remove);

  // Export of the personal data (US-C5).
  router.get('/export', rateLimits.dataExport, validate({ query: noQuerySchema }), personalDataController.download);

  // Account (US-14, US-23, US-24): the limit is checked before validation, so that invalid requests count too.
  router.delete(
    '/',
    rateLimits.accountDeletion,
    validate({ body: accountDeletionSchema }),
    accountController.deleteAccount,
  );
  router.put('/email', rateLimits.emailChange, validate({ body: emailChangeSchema }), accountController.changeEmail);
  router.put(
    '/password',
    rateLimits.passwordChange,
    validate({ body: passwordChangeSchema }),
    accountController.changePassword,
  );

  return router;
}
