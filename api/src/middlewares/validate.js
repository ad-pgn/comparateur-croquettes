import { ValidationError } from '../errors/AppError.js';
import { toFieldErrors } from '../errors/fieldErrors.js';

/**
 * @typedef {object} RequestSchemas
 * @property {import('zod').ZodType} [body] Schema of the JSON body.
 * @property {import('zod').ZodType} [params] Schema of the path parameters (e.g. `/products/:id`).
 * @property {import('zod').ZodType} [query] Schema of the query string. Use `z.strictObject()` so that unknown
 * parameters are refused (docs/api-contract.md, section 3).
 */

/**
 * Builds a middleware that validates the request with Zod schemas before it reaches the controller.
 *
 * The validated and converted values are available in `req.validated.body`, `req.validated.params`
 * and `req.validated.query` (Express 5 does not allow replacing `req.query`). Controllers only read
 * these values, never the raw request. Every invalid field of every part is reported at once (400).
 *
 * @param {RequestSchemas} schemas
 * @returns {import('express').RequestHandler}
 */
export function validate(schemas) {
  const parts = /** @type {const} */ (['params', 'query', 'body']).filter((part) => schemas[part]);

  return (req, res, next) => {
    const validated = {};
    const errors = [];

    for (const part of parts) {
      const result = schemas[part].safeParse(req[part] ?? {});
      if (result.success) {
        validated[part] = result.data;
      } else {
        errors.push(...toFieldErrors(result.error.issues));
      }
    }

    if (errors.length > 0) {
      next(new ValidationError('Some fields are invalid.', errors));
      return;
    }

    req.validated = validated;
    next();
  };
}
