import express from 'express';
import helmet from 'helmet';
import { HealthController } from './controllers/HealthController.js';
import { createErrorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { createApiRouter } from './routes/index.js';
import { HealthService } from './services/HealthService.js';

/**
 * Builds the Express application. Every dependency is passed as a parameter,
 * so that tests can build the application with test doubles and without a database.
 *
 * @param {object} params
 * @param {import('./config/index.js').Config} params.config
 * @param {import('./services/HealthService.js').HealthService} [params.healthService]
 * @param {Pick<Console, 'error'>} [params.logger]
 * @returns {import('express').Express}
 */
export function createApp({ config, healthService = new HealthService(), logger = console }) {
  const app = express();

  // Security headers (and removal of X-Powered-By).
  app.use(helmet());
  // JSON bodies only, with a size limit.
  app.use(express.json({ limit: config.bodyLimit }));

  const healthController = new HealthController({ healthService });
  app.use('/api', createApiRouter({ healthController }));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return app;
}
