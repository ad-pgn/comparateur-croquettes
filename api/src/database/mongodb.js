import { MongoClient } from 'mongodb';

/**
 * Creates the MongoDB client (official driver) authenticated with the application user.
 * The user is defined in the application database (`database/mongo-init/01-app-user.js`),
 * so it is also the authentication database.
 *
 * @param {import('../config/index.js').DatabaseConfig} config
 * @returns {MongoClient}
 */
export function createMongoClient({ host, port, database, user, password }) {
  const credentials = `${encodeURIComponent(user)}:${encodeURIComponent(password)}`;
  const uri = `mongodb://${credentials}@${host}:${port}/${encodeURIComponent(database)}`;

  return new MongoClient(uri, {
    authSource: database,
    appName: 'comparateur-croquettes-api',
    // Fail fast when the server cannot be reached, instead of waiting 30 seconds.
    serverSelectionTimeoutMS: 5000,
  });
}

/**
 * Health check of MongoDB: resolves if the server answers a ping.
 *
 * @param {import('mongodb').Db} db
 * @returns {() => Promise<void>}
 */
export function createMongoCheck(db) {
  return async () => {
    await db.command({ ping: 1 });
  };
}
