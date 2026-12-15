import { Router } from 'express';
import { createRateLimits } from '../middlewares/rateLimit.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import {
  loginSchema,
  passwordResetConfirmSchema,
  passwordResetRequestSchema,
  passwordResetVerifySchema,
  registerSchema,
} from '../validation/auth.js';
import {
  compareQuerySchema,
  exclusionChoiceSchema,
  noQuerySchema,
  productLineListSchema,
  productSearchSchema,
} from '../validation/public.js';
import { createAdminRouter } from './admin.js';
import { createMemberRouter } from './member.js';

/**
 * Builds the router mounted on `/api`.
 *
 * @param {object} controllers
 * @param {import('../controllers/HealthController.js').HealthController} controllers.healthController
 * @param {import('../controllers/AuthController.js').AuthController} controllers.authController
 * @param {import('../controllers/ReferenceController.js').ReferenceController} controllers.referenceController
 * @param {import('../controllers/BrandController.js').BrandController} controllers.brandController
 * @param {import('../controllers/ProductController.js').ProductController} controllers.productController
 * @param {import('../controllers/PriceRecordController.js').PriceRecordController} controllers.priceRecordController
 * @param {import('../controllers/ImportController.js').ImportController} controllers.importController
 * @param {import('../controllers/PublicProductController.js').PublicProductController} controllers.publicProductController
 * @param {import('../controllers/PublicReferenceController.js').PublicReferenceController} controllers.publicReferenceController
 * @param {import('../controllers/FavoriteController.js').FavoriteController} controllers.favoriteController
 * @param {import('../controllers/ComparisonController.js').ComparisonController} controllers.comparisonController
 * @param {import('../controllers/SavedSearchController.js').SavedSearchController} controllers.savedSearchController
 * @param {import('../controllers/PersonalDataController.js').PersonalDataController} controllers.personalDataController
 * @param {import('../controllers/AccountController.js').AccountController} controllers.accountController
 * @param {ReturnType<typeof createRateLimits>} [rateLimits] Limits of the sensitive routes (new counters by default).
 * @returns {import('express').Router}
 */
export function createApiRouter(
  {
    healthController,
    authController,
    referenceController,
    brandController,
    productController,
    priceRecordController,
    importController,
    publicProductController,
    publicReferenceController,
    favoriteController,
    comparisonController,
    savedSearchController,
    personalDataController,
    accountController,
  },
  rateLimits = createRateLimits(),
) {
  const router = Router();

  router.get('/health', healthController.getHealth);

  // Public pages: published products only (milestone M5). The slug is checked by the service: a malformed slug is
  // answered like an unknown one (404).
  router.get('/products', validate({ query: productSearchSchema }), publicProductController.search);
  // Before `/products/:slug`, which would take « compare » for a slug.
  router.get('/products/compare', validate({ query: compareQuerySchema }), publicProductController.compare);
  router.get('/products/:slug', publicProductController.get);

  // Choices of the filters of the public site (US-02).
  const noQuery = validate({ query: noQuerySchema });
  router.get('/brands', noQuery, publicReferenceController.brands);
  router.get('/product-lines', validate({ query: productLineListSchema }), publicReferenceController.productLines);
  router.get('/life-stages', noQuery, publicReferenceController.lifeStages);
  router.get('/body-sizes', noQuery, publicReferenceController.bodySizes);
  router.get('/specific-needs', noQuery, publicReferenceController.specificNeeds);
  router.get('/constituents', noQuery, publicReferenceController.constituents);
  // Choices of the exclusions (US-03).
  router.get('/ingredients', validate({ query: exclusionChoiceSchema }), publicReferenceController.ingredients);
  router.get('/additives', validate({ query: exclusionChoiceSchema }), publicReferenceController.additives);

  // The limit is checked before validation: invalid requests count too.
  router.post('/auth/register', rateLimits.register, validate({ body: registerSchema }), authController.register);
  router.post('/auth/login', rateLimits.login, validate({ body: loginSchema }), authController.login);
  router.post('/auth/logout', requireAuth, authController.logout);
  router.get('/auth/me', authController.me);
  router.post(
    '/auth/password-reset',
    rateLimits.passwordResetRequest,
    validate({ body: passwordResetRequestSchema }),
    authController.requestPasswordReset,
  );
  // Verification and confirmation share the same counter.
  router.post(
    '/auth/password-reset/verify',
    rateLimits.passwordResetConfirm,
    validate({ body: passwordResetVerifySchema }),
    authController.verifyPasswordResetToken,
  );
  router.post(
    '/auth/password-reset/confirm',
    rateLimits.passwordResetConfirm,
    validate({ body: passwordResetConfirmSchema }),
    authController.confirmPasswordReset,
  );

  // Member area: members only (milestone M7).
  router.use(
    '/me',
    createMemberRouter(
      { favoriteController, comparisonController, savedSearchController, accountController, personalDataController },
      rateLimits,
    ),
  );

  // Back office: administrators only (US-15).
  router.use(
    '/admin',
    createAdminRouter({
      referenceController,
      brandController,
      productController,
      priceRecordController,
      importController,
    }),
  );

  return router;
}
