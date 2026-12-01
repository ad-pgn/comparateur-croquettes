import { ZodError } from 'zod';
import {
  AppError,
  InvalidJsonError,
  NotFoundError,
  PayloadTooLargeError,
  ValidationError,
} from '../errors/AppError.js';

/**
 * Converts any error into an `AppError`, the only kind of error sent to the client.
 *
 * @param {unknown} error
 * @returns {AppError | null} `null` for an unexpected error.
 */
function toAppError(error) {
  if (error instanceof AppError) {
    return error;
  }
  if (error instanceof ZodError) {
    return new ValidationError(
      'Some fields are invalid.',
      error.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    );
  }
  // Errors raised by express.json() while reading the body.
  if (error?.type === 'entity.parse.failed') {
    return new InvalidJsonError();
  }
  if (error?.type === 'entity.too.large') {
    return new PayloadTooLargeError();
  }
  return null;
}

/**
 * Builds the middleware that answers every error with a Problem Details body (RFC 9457).
 * Unexpected errors are logged on the server and answered with a generic 500:
 * no stack trace, SQL message or internal detail ever reaches the client.
 *
 * @param {object} deps
 * @param {Pick<Console, 'error'>} deps.logger
 * @returns {import('express').ErrorRequestHandler}
 */
export function createErrorHandler({ logger }) {
  // Express recognises an error handler by its four parameters.
  // eslint-disable-next-line no-unused-vars
  return (error, req, res, next) => {
    const appError = toAppError(error);

    const problem = appError
      ? {
          type: 'about:blank',
          title: appError.title,
          status: appError.status,
          code: appError.code,
          detail: appError.detail,
          ...(appError.errors?.length ? { errors: appError.errors } : {}),
        }
      : {
          type: 'about:blank',
          title: 'Internal server error',
          status: 500,
          code: 'INTERNAL_ERROR',
          detail: 'An unexpected error occurred.',
        };

    if (!appError) {
      logger.error(`${req.method} ${req.originalUrl}`, error);
    }

    res.status(problem.status).type('application/problem+json').json(problem);
  };
}

/**
 * Answers 404 for any request that no route handled.
 *
 * @type {import('express').RequestHandler}
 */
export function notFoundHandler(req, res, next) {
  next(new NotFoundError(`No route matches ${req.method} ${req.path}.`));
}
