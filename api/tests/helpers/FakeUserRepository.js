import { ConflictError } from '../../src/errors/AppError.js';

/** In-memory replacement of `UserRepository`, with the same behaviour (unique email address). */
export class FakeUserRepository {
  users = [];

  /** @param {string} email */
  async existsByEmail(email) {
    return this.users.some((user) => user.email === email);
  }

  /** @param {{ email: string, passwordHash: string, privacyAcceptedAt: Date, lastLoginAt?: Date, role?: string }} account */
  async create({ email, passwordHash, privacyAcceptedAt, lastLoginAt = null, role = 'member' }) {
    if (await this.existsByEmail(email)) {
      throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
    }
    const user = { id: this.users.length + 1, email, passwordHash, privacyAcceptedAt, lastLoginAt, role };
    this.users.push(user);
    return { id: user.id, email, role };
  }

  /** @param {number} id */
  async findById(id) {
    const user = this.users.find((candidate) => candidate.id === id);
    return user ? { id: user.id, email: user.email, role: user.role } : null;
  }

  /** @param {string} email */
  async findByEmail(email) {
    const user = this.users.find((candidate) => candidate.email === email);
    return user ? { id: user.id, email: user.email, role: user.role } : null;
  }

  /**
   * @param {number} id
   * @param {Date} at
   */
  async recordLogin(id, at) {
    this.users.find((user) => user.id === id).lastLoginAt = at;
  }

  /**
   * @param {number} id
   * @param {string} passwordHash
   */
  async updatePasswordHash(id, passwordHash) {
    this.users.find((user) => user.id === id).passwordHash = passwordHash;
  }

  /** @param {string} email */
  async findByEmailWithPasswordHash(email) {
    const user = this.users.find((candidate) => candidate.email === email);
    return user ? { id: user.id, email: user.email, role: user.role, passwordHash: user.passwordHash } : null;
  }

  /** @param {number} id */
  async findByIdWithPasswordHash(id) {
    const user = this.users.find((candidate) => candidate.id === id);
    return user ? { id: user.id, email: user.email, role: user.role, passwordHash: user.passwordHash } : null;
  }

  /**
   * @param {number} id
   * @param {string} email
   */
  async updateEmail(id, email) {
    if (this.users.some((user) => user.email === email && user.id !== id)) {
      throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
    }
    this.users.find((user) => user.id === id).email = email;
  }

  /** @param {number} id */
  async deleteById(id) {
    const before = this.users.length;
    this.users = this.users.filter((user) => user.id !== id);
    return this.users.length < before;
  }
}
