import { Op, UniqueConstraintError } from 'sequelize';
import { ConflictError } from '../errors/AppError.js';

/**
 * @typedef {object} PublicUser Data of a user that the API may return: never the password hash.
 * @property {number} id
 * @property {string} email
 * @property {'member' | 'admin'} role
 */

/**
 * Data access for user accounts (MySQL, through Sequelize).
 */
export class UserRepository {
  /** @type {import('sequelize').ModelStatic<import('sequelize').Model>} */
  #UserAccount;

  /**
   * @param {object} deps
   * @param {{ UserAccount: import('sequelize').ModelStatic<import('sequelize').Model> }} deps.models
   */
  constructor({ models }) {
    this.#UserAccount = models.UserAccount;
  }

  /**
   * Creates a member account.
   *
   * @param {object} account
   * @param {string} account.email
   * @param {string} account.passwordHash
   * @param {Date} account.privacyAcceptedAt
   * @param {Date | null} [account.lastLoginAt] Date of the registration for a member, who is logged in at once.
   * @param {'member' | 'admin'} [account.role]
   * @returns {Promise<PublicUser>}
   * @throws {ConflictError} `EMAIL_ALREADY_USED` if the address is already used (unique index).
   */
  async create({ email, passwordHash, privacyAcceptedAt, lastLoginAt = null, role = 'member' }) {
    try {
      const user = await this.#UserAccount.create({ email, passwordHash, privacyAcceptedAt, lastLoginAt, role });
      return toPublicUser(user);
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
      }
      throw error;
    }
  }

  /**
   * @param {string} email Normalised address (lower case).
   * @returns {Promise<boolean>}
   */
  async existsByEmail(email) {
    return (await this.#UserAccount.count({ where: { email } })) > 0;
  }

  /**
   * @param {number} id
   * @returns {Promise<PublicUser | null>}
   */
  async findById(id) {
    const user = await this.#UserAccount.findByPk(id);
    return user ? toPublicUser(user) : null;
  }

  /**
   * @param {string} email Normalised address (lower case).
   * @returns {Promise<PublicUser | null>}
   */
  async findByEmail(email) {
    const user = await this.#UserAccount.findOne({ where: { email } });
    return user ? toPublicUser(user) : null;
  }

  /**
   * Replaces the password hash of an account (new password, or stronger hashing settings).
   *
   * @param {number} id
   * @param {string} passwordHash
   * @param {object} [options]
   * @param {import('sequelize').Transaction} [options.transaction]
   * @returns {Promise<void>}
   */
  async updatePasswordHash(id, passwordHash, { transaction } = {}) {
    await this.#UserAccount.update({ passwordHash }, { where: { id }, transaction });
  }

  /**
   * Finds an account by id, with its password hash (to check the current password, RG-21).
   *
   * @param {number} id
   * @returns {Promise<(PublicUser & { passwordHash: string }) | null>}
   */
  async findByIdWithPasswordHash(id) {
    const user = await this.#UserAccount.scope('withPasswordHash').findByPk(id);
    return user ? { ...toPublicUser(user), passwordHash: user.passwordHash } : null;
  }

  /**
   * Replaces the email address of an account (US-23).
   *
   * @param {number} id
   * @param {string} email Normalised address (lower case).
   * @returns {Promise<void>}
   * @throws {ConflictError} `EMAIL_ALREADY_USED` if another account has it (unique index).
   */
  async updateEmail(id, email) {
    try {
      await this.#UserAccount.update({ email }, { where: { id } });
    } catch (error) {
      if (error instanceof UniqueConstraintError) {
        throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
      }
      throw error;
    }
  }

  /**
   * Deletes an account (US-14, RG-17). The database deletes with it its favourites, its saved comparisons (and their
   * products), its sessions and its password reset tokens (`ON DELETE CASCADE`).
   *
   * @param {number} id
   * @returns {Promise<boolean>} False if no account has this id.
   */
  async deleteById(id) {
    return (await this.#UserAccount.destroy({ where: { id } })) > 0;
  }

  /**
   * Records a successful login (issue #134).
   *
   * @param {number} id
   * @param {Date} at
   */
  async recordLogin(id, at) {
    await this.#UserAccount.update({ lastLoginAt: at }, { where: { id } });
  }

  /**
   * Number of member accounts without login since this date (issue #134).
   *
   * @param {Date} before
   * @returns {Promise<number>}
   */
  async countInactiveMembers(before) {
    return this.#UserAccount.count({ where: inactiveMembers(before) });
  }

  /**
   * Deletes the member accounts without login since this date (issue #134), with their data (`ON DELETE CASCADE`,
   * as {@link deleteById}). Administrator accounts are never deleted.
   *
   * @param {Date} before
   * @returns {Promise<number>} Number of accounts deleted.
   */
  async deleteInactiveMembers(before) {
    return this.#UserAccount.destroy({ where: inactiveMembers(before) });
  }

  /**
   * Finds an account by email address, with its password hash (for authentication only).
   *
   * @param {string} email
   * @returns {Promise<(PublicUser & { passwordHash: string }) | null>}
   */
  async findByEmailWithPasswordHash(email) {
    const user = await this.#UserAccount.scope('withPasswordHash').findOne({ where: { email } });
    return user ? { ...toPublicUser(user), passwordHash: user.passwordHash } : null;
  }
}

/**
 * @param {import('sequelize').Model} user
 * @returns {PublicUser}
 */
function toPublicUser(user) {
  return { id: user.id, email: user.email, role: user.role };
}

/**
 * Member accounts without login since this date: the last login, or the creation for an account that has none (created
 * before the column existed).
 *
 * @param {Date} before
 */
function inactiveMembers(before) {
  return {
    role: 'member',
    [Op.or]: [{ lastLoginAt: { [Op.lt]: before } }, { lastLoginAt: null, createdAt: { [Op.lt]: before } }],
  };
}
