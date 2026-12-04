import { Router } from 'express';
import { createRateLimits } from '../middlewares/rateLimit.js';
import { requireAuth } from '../middlewares/requireAuth.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema, registerSchema } from '../validation/auth.js';

/**
 * Builds the router mounted on `/api`.
 *
 * @param {object} controllers
 * @param {import('../controllers/HealthController.js').HealthController} controllers.healthController
 * @param {import('../controllers/AuthController.js').AuthController} controllers.authController
 * @param {ReturnType<typeof createRateLimits>} [rateLimits] Limits of the sensitive routes (new counters by default).
 * @returns {import('express').Router}
 */
export function createApiRouter({ healthController, authController }, rateLimits = createRateLimits()) {
  const router = Router();

  router.get('/health', healthController.getHealth);

  // The limit is checked before validation: invalid requests count too.
  router.post('/auth/register', rateLimits.register, validate({ body: registerSchema }), authController.register);
  router.post('/auth/login', rateLimits.login, validate({ body: loginSchema }), authController.login);
  router.post('/auth/logout', requireAuth, authController.logout);
  router.get('/auth/me', authController.me);

  return router;
}
