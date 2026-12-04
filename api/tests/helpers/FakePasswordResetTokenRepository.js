/** In-memory replacement of `PasswordResetTokenRepository`. */
export class FakePasswordResetTokenRepository {
  tokens = [];

  /**
   * @param {number} userAccountId
   * @param {{ tokenHash: string, expiresAt: Date }} token
   */
  async replaceForUser(userAccountId, { tokenHash, expiresAt }) {
    await this.deleteUnusedForUser(userAccountId);
    this.tokens.push({ id: this.tokens.length + 1, userAccountId, tokenHash, expiresAt, usedAt: null });
  }

  /** @param {string} tokenHash */
  async findByHash(tokenHash) {
    const token = this.tokens.find((candidate) => candidate.tokenHash === tokenHash);
    return token ? { ...token } : null;
  }

  /**
   * @param {number} id
   * @param {Date} usedAt
   */
  async markUsed(id, usedAt) {
    const token = this.tokens.find((candidate) => candidate.id === id);
    if (!token || token.usedAt) {
      return false;
    }
    token.usedAt = usedAt;
    return true;
  }

  /** @param {number} userAccountId */
  async deleteUnusedForUser(userAccountId) {
    this.tokens = this.tokens.filter((token) => token.userAccountId !== userAccountId || token.usedAt);
  }
}
