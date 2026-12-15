import { createApp } from './app.js';
import { SessionStore } from './auth/SessionStore.js';
import { OpenPetFoodFactsClient } from './clients/OpenPetFoodFactsClient.js';
import { loadConfig } from './config/index.js';
import { createMongoCheck, createMongoClient } from './database/mongodb.js';
import { createMysqlCheck, createSequelize } from './database/mysql.js';
import { EmailService } from './email/EmailService.js';
import { createMailTransport } from './email/transport.js';
import { initModels } from './models/index.js';
import { BrandRepository } from './repositories/BrandRepository.js';
import { ComparisonRepository } from './repositories/ComparisonRepository.js';
import { FavoriteRepository } from './repositories/FavoriteRepository.js';
import { ImportRepository } from './repositories/ImportRepository.js';
import { PriceRecordRepository } from './repositories/PriceRecordRepository.js';
import { ProductRepository } from './repositories/ProductRepository.js';
import { PublicProductRepository } from './repositories/PublicProductRepository.js';
import { PublicReferenceRepository } from './repositories/PublicReferenceRepository.js';
import { PasswordResetTokenRepository } from './repositories/PasswordResetTokenRepository.js';
import { PersonalDataRepository } from './repositories/PersonalDataRepository.js';
import { ReferenceRepository } from './repositories/ReferenceRepository.js';
import { SavedSearchRepository } from './repositories/SavedSearchRepository.js';
import { UserRepository } from './repositories/UserRepository.js';
import { AuthService } from './services/AuthService.js';
import { BrandService } from './services/BrandService.js';
import { ComparisonService } from './services/ComparisonService.js';
import { FavoriteService } from './services/FavoriteService.js';
import { HealthService } from './services/HealthService.js';
import { ImportService } from './services/ImportService.js';
import { PasswordResetService } from './services/PasswordResetService.js';
import { PasswordService } from './services/PasswordService.js';
import { PersonalDataService } from './services/PersonalDataService.js';
import { PriceRecordService } from './services/PriceRecordService.js';
import { ProductService } from './services/ProductService.js';
import { PublicProductService } from './services/PublicProductService.js';
import { PublicReferenceService } from './services/PublicReferenceService.js';
import { ReferenceService } from './services/ReferenceService.js';
import { SavedSearchService } from './services/SavedSearchService.js';

/**
 * Entry point: reads the configuration, connects to the databases, starts the HTTP server
 * and stops everything cleanly.
 */
async function main() {
  let config;
  try {
    config = loadConfig();
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }

  const sequelize = createSequelize(config.mysql);
  const models = initModels(sequelize);
  const mongoClient = createMongoClient(config.mongo);

  try {
    await sequelize.authenticate();
  } catch (error) {
    console.error(`Cannot connect to MySQL (${config.mysql.host}:${config.mysql.port}): ${error.message}`);
    await sequelize.close();
    process.exit(1);
  }

  try {
    await mongoClient.connect();
  } catch (error) {
    console.error(`Cannot connect to MongoDB (${config.mongo.host}:${config.mongo.port}): ${error.message}`);
    await sequelize.close();
    await mongoClient.close();
    process.exit(1);
  }

  const mongoDb = mongoClient.db(config.mongo.database);
  const healthService = new HealthService({
    checks: { mysql: createMysqlCheck(sequelize), mongodb: createMongoCheck(mongoDb) },
  });

  const sessionStore = new SessionStore({ models, ttlMs: config.session.ttlMs });
  // Expired sessions are deleted every 15 minutes (they are already refused when read).
  const cleanup = setInterval(
    () => {
      sessionStore.clearExpired().catch((error) => console.error('Expired sessions cleanup failed', error));
    },
    15 * 60 * 1000,
  );
  cleanup.unref();

  const userRepository = new UserRepository({ models });
  const passwordService = new PasswordService();
  const mailTransport = createMailTransport(config.mail);
  const authService = new AuthService({ userRepository, passwordService });
  const passwordResetService = new PasswordResetService({
    userRepository,
    tokenRepository: new PasswordResetTokenRepository({ models }),
    passwordService,
    emailService: new EmailService({ transport: mailTransport, from: config.mail.from }),
    sessions: sessionStore,
    // Managed transaction: committed at the end, rolled back if the work throws.
    runInTransaction: (work) => sequelize.transaction(work),
    appOrigin: config.appOrigin,
  });

  const referenceService = new ReferenceService({ referenceRepository: new ReferenceRepository({ models }) });
  const brandService = new BrandService({ brandRepository: new BrandRepository({ models }) });
  const productRepository = new ProductRepository({ models });
  const productService = new ProductService({ productRepository });
  const importService = new ImportService({
    importRepository: new ImportRepository({ db: mongoDb }),
    openPetFoodFactsClient: new OpenPetFoodFactsClient(config.opff),
    productRepository,
    productService,
  });
  const priceRecordRepository = new PriceRecordRepository({ models });
  const priceRecordService = new PriceRecordService({ priceRecordRepository });
  const publicProductService = new PublicProductService({
    publicProductRepository: new PublicProductRepository({ models }),
    priceRecordRepository,
  });
  const comparisonRepository = new ComparisonRepository({ sequelize, models });
  const comparisonService = new ComparisonService({ comparisonRepository });
  const savedSearchRepository = new SavedSearchRepository({ sequelize, models });
  const savedSearchService = new SavedSearchService({ savedSearchRepository });
  const favoriteRepository = new FavoriteRepository({ models });
  const favoriteService = new FavoriteService({ favoriteRepository, publicProductService });
  const personalDataService = new PersonalDataService({
    personalDataRepository: new PersonalDataRepository({ models }),
    favoriteRepository,
    comparisonRepository,
    savedSearchRepository,
    appOrigin: config.appOrigin,
  });
  const publicReferenceService = new PublicReferenceService({
    publicReferenceRepository: new PublicReferenceRepository({ models }),
  });

  const app = createApp({
    config,
    healthService,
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
    sessionStore,
  });
  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port} (${config.env})`);
  });

  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) {
      return;
    }
    stopping = true;
    clearInterval(cleanup);
    console.log(`${signal} received, closing the server and the database connections`);
    server.close(async () => {
      mailTransport.close();
      await Promise.allSettled([sequelize.close(), mongoClient.close()]);
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

await main();
