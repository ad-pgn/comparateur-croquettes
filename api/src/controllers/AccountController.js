/**
 * HTTP entry points of the account of the member logged in (`/api/me`, US-23).
 */
export class AccountController {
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
   * `PUT /api/me/email`: changes the email address, with the current password (RG-21). The session is kept: it
   * holds the id and the role of the account, not its address.
   */
  changeEmail = async (req, res) => {
    res.json({ data: await this.#authService.changeEmail(req.session.user.id, req.validated.body) });
  };
}
