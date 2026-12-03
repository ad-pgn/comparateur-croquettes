import { ForbiddenError } from '../errors/AppError.js';

/** Methods that only read data: never refused because of their origin. */
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Builds the middleware that refuses state-changing requests coming from another site (CSRF).
 *
 * Browsers send the `Origin` header with every `POST`, `PUT`, `PATCH` and `DELETE` request, and a page
 * cannot change it. A request whose origin is missing or differs from the web application is refused
 * with 403. This is the second layer of protection, after the `SameSite=Lax` session cookie
 * (docs/architecture.md, section 4; OWASP CSRF Prevention Cheat Sheet).
 *
 * @param {object} options
 * @param {string} options.allowedOrigin Origin of the web application, e.g. `https://example.com`.
 * @returns {import('express').RequestHandler}
 */
export function requireSameOrigin({ allowedOrigin }) {
  return (req, res, next) => {
    if (SAFE_METHODS.has(req.method) || req.get('origin') === allowedOrigin) {
      next();
      return;
    }
    next(new ForbiddenError('Requests that change data must come from the application.', 'FORBIDDEN_ORIGIN'));
  };
}
