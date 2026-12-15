import express from 'express';
import helmet from 'helmet';
import { createSessionMiddleware } from './auth/sessions.js';
import { MemorySessionStore } from './auth/MemorySessionStore.js';
import { AccountController } from './controllers/AccountController.js';
import { AuthController } from './controllers/AuthController.js';
import { BrandController } from './controllers/BrandController.js';
import { ComparisonController } from './controllers/ComparisonController.js';
import { FavoriteController } from './controllers/FavoriteController.js';
import { HealthController } from './controllers/HealthController.js';
import { ImportController } from './controllers/ImportController.js';
import { PersonalDataController } from './controllers/PersonalDataController.js';
import { PriceRecordController } from './controllers/PriceRecordController.js';
import { ProductController } from './controllers/ProductController.js';
import { PublicProductController } from './controllers/PublicProductController.js';
import { PublicReferenceController } from './controllers/PublicReferenceController.js';
import { ReferenceController } from './controllers/ReferenceController.js';
import { SavedSearchController } from './controllers/SavedSearchController.js';
import { createErrorHandler, notFoundHandler } from './middlewares/errorHandler.js';
import { requireSameOrigin } from './middlewares/requireSameOrigin.js';
import { createApiRouter } from './routes/index.js';
import { HealthService } from './services/HealthService.js';

/**
 * Builds the Express application. Every dependency is passed as a parameter,
 * so that tests can build the application with test doubles and without a database.
 *
 * @param {object} params
 * @param {import('./config/index.js').Config} params.config
 * @param {import('./services/HealthService.js').HealthService} [params.healthService]
 * @param {import('./services/AuthService.js').AuthService} [params.authService]
 * @param {import('./services/PasswordResetService.js').PasswordResetService} [params.passwordResetService]
 * @param {import('./services/ReferenceService.js').ReferenceService} [params.referenceService]
 * @param {import('./services/BrandService.js').BrandService} [params.brandService]
 * @param {import('./services/ProductService.js').ProductService} [params.productService]
 * @param {import('./services/PriceRecordService.js').PriceRecordService} [params.priceRecordService]
 * @param {import('./services/ImportService.js').ImportService} [params.importService]
 * @param {import('./services/PublicProductService.js').PublicProductService} [params.publicProductService]
 * @param {import('./services/PublicReferenceService.js').PublicReferenceService} [params.publicReferenceService]
 * @param {import('./services/FavoriteService.js').FavoriteService} [params.favoriteService]
 * @param {import('./services/ComparisonService.js').ComparisonService} [params.comparisonService]
 * @param {import('./services/SavedSearchService.js').SavedSearchService} [params.savedSearchService]
 * @param {import('./services/PersonalDataService.js').PersonalDataService} [params.personalDataService]
 * @param {ReturnType<import('./middlewares/rateLimit.js').createRateLimits>} [params.rateLimits] Limits of the
 *   sensitive routes (tests may use lower ones).
 * @param {import('express-session').Store & { destroyAllForUser: Function }} [params.sessionStore] MySQL store in
 *   production; in-memory when omitted (tests).
 * @param {Pick<Console, 'error'>} [params.logger]
 * @returns {import('express').Express}
 */
export function createApp({
  config,
  healthService = new HealthService(),
  authService,
  passwordResetService,
  referenceService,
  brandService,
  productService,
  priceRecordService,
  importService,
  publicProductService,
  publicReferenceService,
  favoriteService,
  comparisonService,
  savedSearchService,
  personalDataService,
  rateLimits,
  sessionStore = new MemorySessionStore(),
  logger = console,
}) {
  const app = express();

  // Behind the reverse proxy (production), trust its X-Forwarded-* headers: real client address
  // and HTTPS detection, needed to send the Secure session cookie.
  if (config.env === 'production') {
    app.set('trust proxy', 1);
  }

  // Security headers (and removal of X-Powered-By).
  app.use(helmet());
  // CSRF: state-changing requests from another site are refused before their body is even read.
  app.use(requireSameOrigin({ allowedOrigin: config.appOrigin }));
  // JSON bodies only, with a size limit.
  app.use(express.json({ limit: config.bodyLimit }));
  // Server-side session (cookie with the session id only).
  app.use(createSessionMiddleware({ config: config.session, store: sessionStore }));

  const healthController = new HealthController({ healthService });
  const authController = new AuthController({ authService, passwordResetService });
  const referenceController = new ReferenceController({ referenceService });
  const brandController = new BrandController({ brandService });
  const productController = new ProductController({ productService, importService });
  const priceRecordController = new PriceRecordController({ priceRecordService });
  const importController = new ImportController({ importService });
  const publicProductController = new PublicProductController({ publicProductService });
  const publicReferenceController = new PublicReferenceController({ publicReferenceService });
  const favoriteController = new FavoriteController({ favoriteService });
  const comparisonController = new ComparisonController({ comparisonService });
  const savedSearchController = new SavedSearchController({ savedSearchService });
  const personalDataController = new PersonalDataController({ personalDataService });
  const accountController = new AccountController({ authService, sessions: sessionStore });
  app.use(
    '/api',
    createApiRouter(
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
        accountController,
        personalDataController,
      },
      rateLimits,
    ),
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger }));

  return app;
}
