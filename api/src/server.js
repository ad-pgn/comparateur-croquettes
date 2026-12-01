import { createApp } from './app.js';
import { loadConfig } from './config/index.js';
import { createMongoCheck, createMongoClient } from './database/mongodb.js';
import { createMysqlCheck, createSequelize } from './database/mysql.js';
import { initModels } from './models/index.js';
import { HealthService } from './services/HealthService.js';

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
  initModels(sequelize);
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

  const app = createApp({ config, healthService });
  const server = app.listen(config.port, () => {
    console.log(`API listening on http://localhost:${config.port} (${config.env})`);
  });

  let stopping = false;
  const shutdown = (signal) => {
    if (stopping) {
      return;
    }
    stopping = true;
    console.log(`${signal} received, closing the server and the database connections`);
    server.close(async () => {
      await Promise.allSettled([sequelize.close(), mongoClient.close()]);
      process.exit(0);
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

await main();
