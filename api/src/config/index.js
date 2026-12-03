import { z } from 'zod';

const port = (defaultValue) => z.coerce.number().int().min(1).max(65535).default(defaultValue);
const required = z.string({ error: 'Required' }).min(1, 'Required');

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: port(3001),
  BODY_LIMIT: z
    .string()
    .regex(/^\d+(b|kb|mb)$/, 'Must be a size such as 100kb')
    .default('100kb'),
  // Origin of the web application (scheme, host, port), e.g. https://example.com: state-changing
  // requests coming from any other origin are refused.
  APP_ORIGIN: z
    .url({ protocol: /^https?$/ })
    .refine((value) => new URL(value).origin === value.replace(/\/$/, ''), 'Must be an origin, without path')
    .transform((value) => new URL(value).origin)
    .default('http://localhost:3000'),

  MYSQL_HOST: z.string().min(1).default('127.0.0.1'),
  MYSQL_PORT: port(3307),
  MYSQL_DATABASE: z.string().min(1).default('comparateur_croquettes'),
  MYSQL_APP_USER: required,
  MYSQL_APP_PASSWORD: required,
  MYSQL_SSL_CA: z.string().min(1).optional(),

  MONGO_HOST: z.string().min(1).default('127.0.0.1'),
  MONGO_PORT: port(27018),
  MONGO_DATABASE: z.string().min(1).default('comparateur_croquettes'),
  MONGO_APP_USER: required,
  MONGO_APP_PASSWORD: required,
});

/**
 * @typedef {object} DatabaseConfig
 * @property {string} host
 * @property {number} port
 * @property {string} database
 * @property {string} user Application user (least privilege), never the root user.
 * @property {string} password
 * @property {string} [sslCa] MySQL only: path of the CA certificate used to verify the server.
 */

/**
 * @typedef {object} Config
 * @property {'development' | 'test' | 'production'} env
 * @property {number} port HTTP port of the API.
 * @property {string} bodyLimit Maximum size of a JSON request body (e.g. `100kb`).
 * @property {string} appOrigin Origin of the web application, the only one allowed to change data.
 * @property {Readonly<DatabaseConfig>} mysql
 * @property {Readonly<DatabaseConfig>} mongo
 */

/**
 * Reads and validates the configuration from environment variables.
 * The API refuses to start with an invalid configuration. Error messages name the
 * invalid variables but never show their values (passwords).
 *
 * @param {Record<string, string | undefined>} [env] Environment variables (defaults to `process.env`).
 * @returns {Readonly<Config>}
 * @throws {Error} If a variable is invalid; the message lists every invalid variable.
 */
export function loadConfig(env = process.env) {
  const result = configSchema.safeParse(env);

  if (!result.success) {
    const problems = result.error.issues.map((issue) => `- ${issue.path.join('.')}: ${issue.message}`).join('\n');
    throw new Error(`Invalid configuration:\n${problems}`);
  }

  const values = result.data;
  return Object.freeze({
    env: values.NODE_ENV,
    port: values.PORT,
    bodyLimit: values.BODY_LIMIT,
    appOrigin: values.APP_ORIGIN,
    mysql: Object.freeze({
      host: values.MYSQL_HOST,
      port: values.MYSQL_PORT,
      database: values.MYSQL_DATABASE,
      user: values.MYSQL_APP_USER,
      password: values.MYSQL_APP_PASSWORD,
      sslCa: values.MYSQL_SSL_CA,
    }),
    mongo: Object.freeze({
      host: values.MONGO_HOST,
      port: values.MONGO_PORT,
      database: values.MONGO_DATABASE,
      user: values.MONGO_APP_USER,
      password: values.MONGO_APP_PASSWORD,
    }),
  });
}
