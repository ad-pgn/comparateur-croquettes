import session from 'express-session';

/** Name of the session cookie: neutral, it does not reveal the framework (unlike the default `connect.sid`). */
export const SESSION_COOKIE = 'cc_session';

/**
 * @typedef {object} SessionUser
 * @property {number} id `user_account.user_account_id`
 * @property {'member' | 'admin'} role
 */

/**
 * Builds the session middleware (server-side sessions, docs/architecture.md, section 4).
 *
 * - No session and no cookie for anonymous visitors (`saveUninitialized: false`).
 * - The lifetime is extended on each request (`rolling`): a session expires after a period without activity.
 * - Cookie: `HttpOnly` (not readable by JavaScript), `SameSite=Lax` (not sent by other sites on state-changing
 *   requests), `Secure` in production (HTTPS only).
 *
 * @param {object} params
 * @param {import('../config/index.js').SessionConfig} params.config
 * @param {import('express-session').Store} [params.store] Defaults to an in-memory store (tests only).
 * @returns {import('express').RequestHandler}
 */
export function createSessionMiddleware({ config, store }) {
  return session({
    name: SESSION_COOKIE,
    secret: config.secret,
    store,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.secureCookie,
      path: '/',
      maxAge: config.ttlMs,
    },
  });
}

/**
 * Opens an authenticated session for a user, with a new session id (protection against session fixation).
 *
 * @param {import('express').Request} req
 * @param {SessionUser} user
 * @returns {Promise<void>}
 */
export async function openSession(req, user) {
  await new Promise((resolve, reject) => req.session.regenerate((error) => (error ? reject(error) : resolve())));
  req.session.user = { id: user.id, role: user.role };
  await new Promise((resolve, reject) => req.session.save((error) => (error ? reject(error) : resolve())));
}

/**
 * Closes the current session: deleted from the store, cookie removed from the browser.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @returns {Promise<void>}
 */
export async function closeSession(req, res) {
  if (req.session) {
    await new Promise((resolve, reject) => req.session.destroy((error) => (error ? reject(error) : resolve())));
  }
  res.clearCookie(SESSION_COOKIE, { path: '/', httpOnly: true, sameSite: 'lax', secure: req.secure });
}
