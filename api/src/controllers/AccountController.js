import { openSession } from '../auth/sessions.js';

/**
 * HTTP entry points of the account of the member logged in (`/api/me`, US-23, US-24).
 */
export class AccountController {
  /** @type {import('../services/AuthService.js').AuthService} */
  #authService;

  /** @type {{ destroyAllForUser: (userId: number, options?: { exceptSessionId?: string }) => Promise<number> }} */
  #sessions;

  /**
   * @param {object} deps
   * @param {import('../services/AuthService.js').AuthService} deps.authService
   * @param {{ destroyAllForUser: (userId: number, options?: { exceptSessionId?: string }) => Promise<number> }} deps.sessions
   *   Session store.
   */
  constructor({ authService, sessions }) {
    this.#authService = authService;
    this.#sessions = sessions;
  }

  /**
   * `PUT /api/me/email`: changes the email address, with the current password (RG-21). The session is kept: it
   * holds the id and the role of the account, not its address.
   */
  changeEmail = async (req, res) => {
    res.json({ data: await this.#authService.changeEmail(req.session.user.id, req.validated.body) });
  };

  /**
   * `PUT /api/me/password`: changes the password, with the current one (RG-21). Then the current session gets a new
   * id, and every other session of the member is closed (another device, or a stolen session).
   */
  changePassword = async (req, res) => {
    const user = await this.#authService.changePassword(req.session.user.id, req.validated.body);
    await openSession(req, user);
    await this.#sessions.destroyAllForUser(user.id, { exceptSessionId: req.sessionID });
    res.status(204).end();
  };
}
