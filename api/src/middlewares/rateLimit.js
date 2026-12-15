import { ipKeyGenerator, MINUTE, HOUR, rateLimit } from 'express-rate-limit';
import { TooManyRequestsError } from '../errors/AppError.js';

/**
 * @typedef {object} RateLimitOptions
 * @property {number} windowMs Length of the time window.
 * @property {number} limit Number of requests allowed in the window.
 * @property {(req: import('express').Request) => string} [key] Extra part of the key, added to the client
 *   address (e.g. the email address typed at login).
 * @property {boolean} [skipSuccessfulRequests] Only count requests that fail (status 400 or more).
 */

/**
 * Builds a middleware that limits repeated requests from the same client (brute force, mass sending).
 *
 * - The counter is kept in memory: enough for a single instance of the API; several instances would need a
 *   shared store (e.g. Redis), not planned.
 * - The client is identified by its IP address (an IPv6 address by its /56 network, so that one machine cannot
 *   change address to start again). Behind the reverse proxy, `trust proxy` gives the real address.
 * - Beyond the limit: 429 `TOO_MANY_REQUESTS` in the Problem Details format, with `Retry-After` (seconds).
 *
 * @param {RateLimitOptions} options
 * @returns {import('express').RequestHandler}
 */
export function createRateLimiter({ windowMs, limit, key, skipSuccessfulRequests = false }) {
  return rateLimit({
    windowMs,
    limit,
    skipSuccessfulRequests,
    // RateLimit-* headers of the IETF draft, without the old X-RateLimit-* headers.
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => {
      const client = ipKeyGenerator(req.ip ?? '');
      return key ? `${client}|${key(req)}` : client;
    },
    handler: (req, res, next) => {
      const resetTime = req.rateLimit?.resetTime;
      const seconds = resetTime ? Math.max(1, Math.ceil((resetTime.getTime() - Date.now()) / 1000)) : windowMs / 1000;
      res.set('Retry-After', String(seconds));
      next(new TooManyRequestsError());
    },
  });
}

/**
 * Limits applied to the sensitive routes. Each call creates new counters (one set per application, so that
 * tests do not share them).
 *
 * | Limiter | Limit | Counted by |
 * |---|---|---|
 * | `register` | 10 per hour | IP address |
 * | `login` | 10 failures per 15 minutes | IP address and email address typed |
 * | `passwordResetRequest` | 5 per hour | IP address |
 * | `passwordResetConfirm` | 10 per 15 minutes, link verification and confirmation together | IP address |
 * | `passwordChange` | 10 failures per 15 minutes | IP address and member of the session |
 * | `emailChange` | 10 failures per 15 minutes | IP address and member of the session |
 * | `accountDeletion` | 10 failures per 15 minutes | IP address and member of the session |
 * | `dataExport` | 10 per hour | IP address and member of the session |
 *
 * @returns {Record<'register' | 'login' | 'passwordResetRequest' | 'passwordResetConfirm' | 'passwordChange' | 'emailChange' | 'accountDeletion' | 'dataExport', import('express').RequestHandler>}
 */
export function createRateLimits() {
  return {
    register: createRateLimiter({ windowMs: HOUR, limit: 10 }),
    login: createRateLimiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      // The address typed, normalised: changing its case does not give new attempts.
      key: (req) =>
        String(req.body?.email ?? '')
          .trim()
          .toLowerCase(),
    }),
    passwordResetRequest: createRateLimiter({ windowMs: HOUR, limit: 5 }),
    passwordResetConfirm: createRateLimiter({ windowMs: 15 * MINUTE, limit: 10 }),
    // Guessing of the current password (RG-21) from a stolen session: only failures count (US-23, US-24).
    passwordChange: createRateLimiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      key: (req) => String(req.session?.user?.id ?? ''),
    }),
    emailChange: createRateLimiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      key: (req) => String(req.session?.user?.id ?? ''),
    }),
    // Same guessing of the password, to erase the account from a stolen session (US-14).
    accountDeletion: createRateLimiter({
      windowMs: 15 * MINUTE,
      limit: 10,
      skipSuccessfulRequests: true,
      key: (req) => String(req.session?.user?.id ?? ''),
    }),
    // Every export reads all the data of the account: a script cannot repeat it without end (US-C5).
    dataExport: createRateLimiter({
      windowMs: HOUR,
      limit: 10,
      key: (req) => String(req.session?.user?.id ?? ''),
    }),
  };
}
