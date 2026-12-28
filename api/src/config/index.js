import { z } from 'zod';

const port = (defaultValue) => z.coerce.number().int().min(1).max(65535).default(defaultValue);
const required = z.string({ error: 'Required' }).min(1, 'Required');
// Optional text: an empty value counts as not set. Docker Compose passes `SMTP_USER=` when the
// production environment file leaves it empty (docker-compose.prod.yml, issue #140).
const optional = z.preprocess((value) => (value === '' ? undefined : value), z.string().min(1).optional());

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
  // Key used to sign the session cookie: a long random value, different in each environment.
  SESSION_SECRET: z.string({ error: 'Required' }).min(32, 'Must contain at least 32 characters'),
  // A session expires after this many hours without any request.
  SESSION_TTL_HOURS: z.coerce.number().int().min(1).max(720).default(24),

  MYSQL_HOST: z.string().min(1).default('127.0.0.1'),
  MYSQL_PORT: port(3307),
  MYSQL_DATABASE: z.string().min(1).default('comparateur_croquettes'),
  MYSQL_APP_USER: required,
  MYSQL_APP_PASSWORD: required,
  MYSQL_SSL_CA: optional,

  // Email sending (SMTP). Development: Mailpit captures every email (http://localhost:8025).
  SMTP_HOST: z.string().min(1).default('127.0.0.1'),
  SMTP_PORT: port(1025),
  SMTP_SECURE: z
    .enum(['true', 'false'], 'Must be true or false')
    .default('false')
    .transform((value) => value === 'true'),
  SMTP_USER: optional,
  SMTP_PASSWORD: optional,
  MAIL_FROM: z.string().min(3).default('comparateur-croquettes <no-reply@comparateur-croquettes.test>'),

  MONGO_HOST: z.string().min(1).default('127.0.0.1'),
  MONGO_PORT: port(27018),
  MONGO_DATABASE: z.string().min(1).default('comparateur_croquettes'),
  MONGO_APP_USER: required,
  MONGO_APP_PASSWORD: required,

  // Open Pet Food Facts (US-20): base address of the API, and time after which a call is given up.
  OPFF_BASE_URL: z
    .url({ protocol: /^https$/, error: 'Must be an https origin' })
    .refine((value) => new URL(value).origin === value.replace(/\/$/, ''), 'Must be an origin, without path')
    .transform((value) => new URL(value).origin)
    .default('https://world.openpetfoodfacts.org'),
  OPFF_TIMEOUT_MS: z.coerce.number().int().min(1000).max(60000).default(10000),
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
 * @typedef {object} SessionConfig
 * @property {string} secret Key used to sign the session cookie.
 * @property {number} ttlMs Inactivity time after which a session expires, in milliseconds.
 * @property {boolean} secureCookie Cookie only sent over HTTPS (production).
 */

/**
 * @typedef {object} MailConfig
 * @property {string} host SMTP server.
 * @property {number} port
 * @property {boolean} secure TLS from the start of the connection (port 465).
 * @property {string} [user]
 * @property {string} [password]
 * @property {string} from Sender, e.g. `comparateur-croquettes <no-reply@example.com>`.
 */

/**
 * @typedef {object} Config
 * @property {'development' | 'test' | 'production'} env
 * @property {number} port HTTP port of the API.
 * @property {string} bodyLimit Maximum size of a JSON request body (e.g. `100kb`).
 * @property {string} appOrigin Origin of the web application, the only one allowed to change data.
 * @property {Readonly<SessionConfig>} session
 * @property {Readonly<MailConfig>} mail
 * @property {Readonly<DatabaseConfig>} mysql
 * @property {Readonly<DatabaseConfig>} mongo
 * @property {Readonly<OpenPetFoodFactsConfig>} opff
 */

/**
 * @typedef {object} OpenPetFoodFactsConfig
 * @property {string} baseUrl Origin of the API, e.g. `https://world.openpetfoodfacts.org`.
 * @property {number} timeoutMs Time after which a call is given up, in milliseconds.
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
    session: Object.freeze({
      secret: values.SESSION_SECRET,
      ttlMs: values.SESSION_TTL_HOURS * 60 * 60 * 1000,
      secureCookie: values.NODE_ENV === 'production',
    }),
    mail: Object.freeze({
      host: values.SMTP_HOST,
      port: values.SMTP_PORT,
      secure: values.SMTP_SECURE,
      user: values.SMTP_USER,
      password: values.SMTP_PASSWORD,
      from: values.MAIL_FROM,
    }),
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
    opff: Object.freeze({
      baseUrl: values.OPFF_BASE_URL,
      timeoutMs: values.OPFF_TIMEOUT_MS,
    }),
  });
}
