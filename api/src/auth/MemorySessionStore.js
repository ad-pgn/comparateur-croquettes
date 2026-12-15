import session from 'express-session';

/**
 * Session store in memory, used when no store is given (tests). Same as the store of `express-session`, plus
 * `destroyAllForUser`, so that closing the other sessions of a member (RG-21) works as with `SessionStore` (MySQL).
 */
export class MemorySessionStore extends session.MemoryStore {
  /**
   * @param {number} userAccountId
   * @param {object} [options]
   * @param {string} [options.exceptSessionId] Session kept open (the current one).
   * @returns {Promise<number>} Number of sessions deleted.
   */
  async destroyAllForUser(userAccountId, { exceptSessionId } = {}) {
    let deleted = 0;
    for (const [sessionId, data] of Object.entries(this.sessions)) {
      if (sessionId !== exceptSessionId && JSON.parse(data).user?.id === userAccountId) {
        delete this.sessions[sessionId];
        deleted += 1;
      }
    }
    return deleted;
  }
}
