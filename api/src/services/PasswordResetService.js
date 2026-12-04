import { createHash, randomBytes } from 'node:crypto';
import { appLink, passwordResetEmail } from '../email/templates.js';
import { InvalidResetTokenError } from '../errors/AppError.js';

/** Lifetime of a reset link (RG-22). */
export const RESET_TOKEN_VALIDITY_MINUTES = 60;

/**
 * SHA-256 hash of a token, in hexadecimal: what the database stores. The token is random (256 bits), so a fast
 * hash is enough, and it can be looked up directly (docs/data-model/data-dictionary.md).
 *
 * @param {string} token
 * @returns {string}
 */
export function hashResetToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * Password reset by email (US-25, RG-22).
 */
export class PasswordResetService {
  /** @type {object} */
  #deps;

  /**
   * @param {object} deps
   * @param {import('../repositories/UserRepository.js').UserRepository} deps.userRepository
   * @param {import('../repositories/PasswordResetTokenRepository.js').PasswordResetTokenRepository} deps.tokenRepository
   * @param {import('./PasswordService.js').PasswordService} deps.passwordService
   * @param {import('../email/EmailService.js').EmailService} deps.emailService
   * @param {{ destroyAllForUser: (userId: number) => Promise<number> }} deps.sessions Session store.
   * @param {<T>(work: (transaction?: import('sequelize').Transaction) => Promise<T>) => Promise<T>} deps.runInTransaction
   * @param {string} deps.appOrigin Origin of the web application, for the link of the email.
   * @param {() => Date} [deps.now]
   * @param {Pick<Console, 'error'>} [deps.logger]
   */
  constructor({ now = () => new Date(), logger = console, ...deps }) {
    this.#deps = { now, logger, ...deps };
  }

  /**
   * Handles a reset request. Nothing tells the caller whether the address has an account: the controller
   * answers before this work is done, and this method never throws (failures are logged).
   *
   * If an account exists: a new random token (256 bits) replaces the previous ones, and the link is sent by email.
   * The token is placed after `#` in the link: browsers never send this part of an address to a server, nor in
   * the `Referer` header, so it cannot end up in server logs.
   *
   * @param {string} email Normalised address.
   * @returns {Promise<void>}
   */
  async requestReset(email) {
    const { userRepository, tokenRepository, emailService, appOrigin, now, logger } = this.#deps;
    try {
      const user = await userRepository.findByEmail(email);
      if (!user) {
        return;
      }

      const token = randomBytes(32).toString('base64url');
      const expiresAt = new Date(now().getTime() + RESET_TOKEN_VALIDITY_MINUTES * 60 * 1000);
      await tokenRepository.replaceForUser(user.id, { tokenHash: hashResetToken(token), expiresAt });

      const link = appLink(appOrigin, `/nouveau-mot-de-passe#jeton=${token}`);
      await emailService.send({
        to: user.email,
        ...passwordResetEmail({ link, validityMinutes: RESET_TOKEN_VALIDITY_MINUTES }),
      });
    } catch (error) {
      logger.error('Password reset request failed', error);
    }
  }

  /**
   * Tells whether a reset link can still be used, without using it up: the new password page checks its link as
   * soon as it opens, so that the member does not fill in the form for nothing.
   *
   * @param {string} token
   * @returns {Promise<void>}
   * @throws {InvalidResetTokenError} Unknown, expired or already used token.
   */
  async checkToken(token) {
    const { tokenRepository, now } = this.#deps;
    const stored = await tokenRepository.findByHash(hashResetToken(token));
    if (!stored || stored.usedAt || stored.expiresAt <= now()) {
      throw new InvalidResetTokenError();
    }
  }

  /**
   * Sets a new password with a token received by email. In a single transaction: the token is marked as used,
   * the password replaced and the other links of the member deleted. Then every session of the member is
   * closed (RG-22).
   *
   * @param {object} input Validated by `passwordResetConfirmSchema`.
   * @param {string} input.token
   * @param {string} input.password New password (RG-15).
   * @returns {Promise<number>} Id of the member.
   * @throws {InvalidResetTokenError} Unknown, expired or already used token.
   */
  async resetPassword({ token, password }) {
    const { userRepository, tokenRepository, passwordService, sessions, runInTransaction, now } = this.#deps;
    // Hashed before the transaction, so that the database row stays locked as briefly as possible.
    const passwordHash = await passwordService.hash(password);

    const userId = await runInTransaction(async (transaction) => {
      const stored = await tokenRepository.findByHash(hashResetToken(token), { transaction });
      if (!stored || stored.usedAt || stored.expiresAt <= now()) {
        throw new InvalidResetTokenError();
      }
      if (!(await tokenRepository.markUsed(stored.id, now(), { transaction }))) {
        throw new InvalidResetTokenError();
      }
      await userRepository.updatePasswordHash(stored.userAccountId, passwordHash, { transaction });
      await tokenRepository.deleteUnusedForUser(stored.userAccountId, { transaction });
      return stored.userAccountId;
    });

    await sessions.destroyAllForUser(userId);
    return userId;
  }
}
