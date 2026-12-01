import { z } from 'zod';

const configSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3001),
  BODY_LIMIT: z
    .string()
    .regex(/^\d+(b|kb|mb)$/, 'Must be a size such as 100kb')
    .default('100kb'),
});

/**
 * @typedef {object} Config
 * @property {'development' | 'test' | 'production'} env
 * @property {number} port HTTP port of the API.
 * @property {string} bodyLimit Maximum size of a JSON request body (e.g. `100kb`).
 */

/**
 * Reads and validates the configuration from environment variables.
 * The API refuses to start with an invalid configuration.
 *
 * @param {Record<string, string | undefined>} [env] Environment variables (defaults to `process.env`).
 * @returns {Readonly<Config>}
 * @throws {Error} If a variable is invalid; the message lists every invalid variable.
 */
export function loadConfig(env = process.env) {
  const result = configSchema.safeParse(env);

  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `- ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Invalid configuration:\n${problems}`);
  }

  const values = result.data;
  return Object.freeze({
    env: values.NODE_ENV,
    port: values.PORT,
    bodyLimit: values.BODY_LIMIT,
  });
}
