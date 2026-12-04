import { Op } from 'sequelize';

/**
 * @typedef {object} ResetToken
 * @property {number} id
 * @property {number} userAccountId
 * @property {Date} expiresAt
 * @property {Date | null} usedAt
 */

/**
 * Data access for password reset tokens (RG-22). Only the SHA-256 hash of a token is stored.
 */
export class PasswordResetTokenRepository {
  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #PasswordResetToken;

  /**
   * @param {object} deps
   * @param {{ PasswordResetToken: import('sequelize').ModelStatic<import('sequelize').Model> }} deps.models
   */
  constructor({ models }) {
    this.#PasswordResetToken = models.PasswordResetToken;
  }

  /**
   * Records a new token for a member and deletes the tokens not used yet: a new request makes the
   * previous links unusable.
   *
   * @param {number} userAccountId
   * @param {object} token
   * @param {string} token.tokenHash
   * @param {Date} token.expiresAt
   * @param {object} [options]
   * @param {import('sequelize').Transaction} [options.transaction]
   * @returns {Promise<void>}
   */
  async replaceForUser(userAccountId, { tokenHash, expiresAt }, { transaction } = {}) {
    await this.deleteUnusedForUser(userAccountId, { transaction });
    await this.#PasswordResetToken.create({ userAccountId, tokenHash, expiresAt }, { transaction });
  }

  /**
   * Finds a token by its hash. Within a transaction, the row is locked until the end of it, so that two
   * simultaneous uses of the same link cannot both succeed.
   *
   * @param {string} tokenHash
   * @param {object} [options]
   * @param {import('sequelize').Transaction} [options.transaction]
   * @returns {Promise<ResetToken | null>}
   */
  async findByHash(tokenHash, { transaction } = {}) {
    const row = await this.#PasswordResetToken.findOne({
      where: { tokenHash },
      transaction,
      lock: transaction ? transaction.LOCK.UPDATE : undefined,
    });
    return row ? { id: row.id, userAccountId: row.userAccountId, expiresAt: row.expiresAt, usedAt: row.usedAt } : null;
  }

  /**
   * Marks a token as used, only if it was not already.
   *
   * @param {number} id
   * @param {Date} usedAt
   * @param {object} [options]
   * @param {import('sequelize').Transaction} [options.transaction]
   * @returns {Promise<boolean>} `false` if the token had already been used.
   */
  async markUsed(id, usedAt, { transaction } = {}) {
    const [updated] = await this.#PasswordResetToken.update({ usedAt }, { where: { id, usedAt: null }, transaction });
    return updated === 1;
  }

  /**
   * Deletes the tokens of a member that were not used.
   *
   * @param {number} userAccountId
   * @param {object} [options]
   * @param {import('sequelize').Transaction} [options.transaction]
   * @returns {Promise<void>}
   */
  async deleteUnusedForUser(userAccountId, { transaction } = {}) {
    await this.#PasswordResetToken.destroy({ where: { userAccountId, usedAt: { [Op.is]: null } }, transaction });
  }
}
