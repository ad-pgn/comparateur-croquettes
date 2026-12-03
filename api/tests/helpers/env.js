/** Minimal valid environment for loadConfig (fake credentials, no database is reached). */
export const validEnv = Object.freeze({
  MYSQL_APP_USER: 'app_user',
  MYSQL_APP_PASSWORD: 'mysql-secret',
  MONGO_APP_USER: 'app_user',
  MONGO_APP_PASSWORD: 'mongo-secret',
  SESSION_SECRET: 'test-session-secret-of-at-least-32-characters',
});
