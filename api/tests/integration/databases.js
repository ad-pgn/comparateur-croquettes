import { loadConfig } from '../../src/config/index.js';
import { createMongoClient } from '../../src/database/mongodb.js';
import { createSequelize } from '../../src/database/mysql.js';
import { initModels } from '../../src/models/index.js';

/**
 * Opens the connections used by the API, with the configuration of api/.env.
 *
 * @param {object} [overrides] Settings replacing those of the configuration (e.g. a wrong port).
 * @param {object} [overrides.mysql]
 * @param {object} [overrides.mongo]
 */
export function openDatabases({ mysql = {}, mongo = {} } = {}) {
  const config = loadConfig();
  const sequelize = createSequelize({ ...config.mysql, ...mysql });
  const models = initModels(sequelize);
  const mongoClient = createMongoClient({ ...config.mongo, ...mongo });
  const mongoDb = mongoClient.db(config.mongo.database);

  return {
    config,
    sequelize,
    models,
    mongoClient,
    mongoDb,
    close: () => Promise.allSettled([sequelize.close(), mongoClient.close()]),
  };
}
