import { closeSession, openSession } from '../auth/sessions.js';
import { UnauthorizedError } from '../errors/AppError.js';

/**
 * HTTP entry points of authentication (`/api/auth/...`).
 */
export class AuthController {
  /** @type {import('../services/AuthService.js').AuthService} */
  #authService;

  /**
   * @param {object} deps
   * @param {import('../services/AuthService.js').AuthService} deps.authService
   */
  constructor({ authService }) {
    this.#authService = authService;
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
