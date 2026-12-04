import { closeSession, openSession } from '../auth/sessions.js';
import { UnauthorizedError } from '../errors/AppError.js';

/**
 * HTTP entry points of authentication (`/api/auth/...`).
 */
export class AuthController {
  /** @type {import('../services/AuthService.js').AuthService} */
  #authService;

  /** @type {import('../services/PasswordResetService.js').PasswordResetService} */
  #passwordResetService;

  /**
   * @param {object} deps
   * @param {import('../services/AuthService.js').AuthService} deps.authService
   * @param {import('../services/PasswordResetService.js').PasswordResetService} [deps.passwordResetService]
   */
  constructor({ authService, passwordResetService }) {
    this.#authService = authService;
    this.#passwordResetService = passwordResetService;
  }

  /**
   * `POST /api/auth/register` (US-09): creates the account, then logs the member in (new session).
   *
   * @type {import('express').RequestHandler}
   */
  register = async (req, res) => {
    const user = await this.#authService.register(req.validated.body);
    await openSession(req, user);
    res.status(201).location('/api/auth/me').json({ data: user });
  };

  /**
   * `POST /api/auth/login` (US-10): checks the credentials, then opens a session with a new id.
   *
   * @type {import('express').RequestHandler}
   */
  login = async (req, res) => {
    const user = await this.#authService.authenticate(req.validated.body);
    await openSession(req, user);
    res.json({ data: user });
  };

  /**
   * `POST /api/auth/logout` (US-10): deletes the session and its cookie.
   *
   * @type {import('express').RequestHandler}
   */
  logout = async (req, res) => {
    await closeSession(req, res);
    res.status(204).end();
  };

  /**
   * `POST /api/auth/password-reset` (US-25): always 202, at once, whether the address has an account or not.
   * The work (token, email) goes on after the response, so that the response time does not tell either (RG-22).
   *
   * @type {import('express').RequestHandler}
   */
  requestPasswordReset = (req, res) => {
    void this.#passwordResetService.requestReset(req.validated.body.email);
    res.status(202).end();
  };

  /**
   * `POST /api/auth/password-reset/verify` (US-25): 204 if the link can still be used, 400 `INVALID_RESET_TOKEN`
   * otherwise. The link is not used up. POST rather than GET: the token travels in the body, never in an address
   * that could be written in server logs.
   *
   * @type {import('express').RequestHandler}
   */
  verifyPasswordResetToken = async (req, res) => {
    await this.#passwordResetService.checkToken(req.validated.body.token);
    res.status(204).end();
  };

  /**
   * `POST /api/auth/password-reset/confirm` (US-25): sets the new password and closes every session of the member,
   * including the current one if it belongs to them.
   *
   * @type {import('express').RequestHandler}
   */
  confirmPasswordReset = async (req, res) => {
    const userId = await this.#passwordResetService.resetPassword(req.validated.body);
    if (req.session?.user?.id === userId) {
      await closeSession(req, res);
    }
    res.status(204).end();
  };

  /**
   * `GET /api/auth/me`: the logged-in user, or 401. A session whose account no longer exists is closed.
   *
   * @type {import('express').RequestHandler}
   */
  me = async (req, res) => {
    const sessionUser = req.session?.user;
    const user = sessionUser ? await this.#authService.getUser(sessionUser.id) : null;
    if (!user) {
      if (sessionUser) {
        await closeSession(req, res);
      }
      throw new UnauthorizedError();
    }
    res.json({ data: user });
  };
}
