import { Router } from 'express';

/**
 * Builds the router mounted on `/api`.
 *
 * @param {object} controllers
 * @param {import('../controllers/HealthController.js').HealthController} controllers.healthController
 * @returns {import('express').Router}
 */
export function createApiRouter({ healthController }) {
  const router = Router();

  router.get('/health', healthController.getHealth);

  return router;
}
