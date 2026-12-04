import { Router } from 'express';
import { validate } from '../middlewares/validate.js';
import { registerSchema } from '../validation/auth.js';

/**
 * Builds the router mounted on `/api`.
 *
 * @param {object} controllers
 * @param {import('../controllers/HealthController.js').HealthController} controllers.healthController
 * @param {import('../controllers/AuthController.js').AuthController} controllers.authController
 * @returns {import('express').Router}
 */
export function createApiRouter({ healthController, authController }) {
  const router = Router();

  router.get('/health', healthController.getHealth);

  router.post('/auth/register', validate({ body: registerSchema }), authController.register);
  router.get('/auth/me', authController.me);

  return router;
}
