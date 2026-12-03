import session from 'express-session';
import { Op } from 'sequelize';

/**
 * Session store of `express-session` backed by the `session` table of MySQL (docs/architecture.md, section 4).
 *
 * Sessions survive a restart of the API, can be revoked immediately (logout, password change, account
 * deletion) and can be listed per member thanks to the `user_account_id` column.
 */
export class SessionStore extends session.Store {
  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #Session;

  /** @type {number} */
  #ttlMs;

  /**
   * @param {object} deps
   * @param {{ Session: import('sequelize').ModelStatic<import('sequelize').Model> }} deps.models
   * @param {number} deps.ttlMs Lifetime used when the session cookie has no expiry date.
   */
  constructor({ models, ttlMs }) {
    super();
    this.#Session = models.Session;
    this.#ttlMs = ttlMs;
  }

  /**
   * Reads a session. An expired session is deleted and reported as missing.
   *
   * @param {string} sid
   * @param {(error: unknown, data?: object | null) => void} callback
   */
  get(sid, callback) {
    this.#run(callback, async () => {
      const row = await this.#Session.findByPk(sid);
      if (!row) {
        return null;
      }
      if (row.expiresAt <= new Date()) {
        await row.destroy();
        return null;
      }
      return JSON.parse(row.data);
    });
  }

  /**
   * Creates or replaces a session.
   *
   * @param {string} sid
   * @param {import('express-session').SessionData} data
   * @param {(error?: unknown) => void} [callback]
   */
  set(sid, data, callback) {
    this.#run(callback, async () => {
      await this.#Session.upsert({
        sessionId: sid,
        data: JSON.stringify(data),
        expiresAt: this.#expiresAt(data),
        userAccountId: data.user?.id ?? null,
      });
    });
  }

  /**
   * Extends the lifetime of an active session (called on each request with the `rolling` option).
   *
   * @param {string} sid
   * @param {import('express-session').SessionData} data
   * @param {(error?: unknown) => void} [callback]
   */
  touch(sid, data, callback) {
    this.#run(callback, async () => {
      await this.#Session.update({ expiresAt: this.#expiresAt(data) }, { where: { sessionId: sid } });
    });
  }

  /**
   * Deletes a session.
   *
   * @param {string} sid
   * @param {(error?: unknown) => void} [callback]
   */
  destroy(sid, callback) {
    this.#run(callback, async () => {
      await this.#Session.destroy({ where: { sessionId: sid } });
    });
  }

  /**
   * Deletes every session of a member, for example after a password change or reset.
   *
   * @param {number} userAccountId
   * @param {object} [options]
   * @param {string} [options.exceptSessionId] Session kept open (the current one).
   * @returns {Promise<number>} Number of sessions deleted.
   */
  async destroyAllForUser(userAccountId, { exceptSessionId } = {}) {
    const where = { userAccountId };
    if (exceptSessionId) {
      where.sessionId = { [Op.ne]: exceptSessionId };
    }
    return this.#Session.destroy({ where });
  }

  /**
   * Deletes the expired sessions (run regularly by the server).
   *
   * @returns {Promise<number>} Number of sessions deleted.
   */
  async clearExpired() {
    return this.#Session.destroy({ where: { expiresAt: { [Op.lte]: new Date() } } });
  }

  /**
   * @param {import('express-session').SessionData} data
   * @returns {Date}
   */
  #expiresAt(data) {
    const expires = data.cookie?.expires;
    return expires ? new Date(expires) : new Date(Date.now() + this.#ttlMs);
  }

  /**
   * Runs an asynchronous operation and reports its result with the callback expected by express-session.
   *
   * @param {Function | undefined} callback
   * @param {() => Promise<unknown>} operation
   */
  #run(callback, operation) {
    operation().then(
      (result) => callback?.(null, result),
      (error) => callback?.(error),
    );
  }
}
