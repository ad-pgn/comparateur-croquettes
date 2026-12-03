import { ForbiddenError, UnauthorizedError } from '../errors/AppError.js';

/**
 * Refuses the request with 401 when nobody is logged in. The user of the session is then available
 * in `req.session.user` (`id`, `role`).
 *
 * @type {import('express').RequestHandler}
 */
export function requireAuth(req, res, next) {
  if (!req.session?.user) {
    next(new UnauthorizedError());
    return;
  }
  next();
}

/**
 * Builds a middleware that only lets through a logged-in user with the given role:
 * 401 when nobody is logged in, 403 when the role does not match. Checked by the API on every request,
 * never only by the user interface.
 *
 * @param {'member' | 'admin'} role
 * @returns {import('express').RequestHandler}
 */
export function requireRole(role) {
  return (req, res, next) => {
    const user = req.session?.user;
    if (!user) {
      next(new UnauthorizedError());
      return;
    }
    if (user.role !== role) {
      next(new ForbiddenError());
      return;
    }
    next();
  };
}
