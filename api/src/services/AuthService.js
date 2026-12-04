import { ConflictError } from '../errors/AppError.js';

/**
 * Business rules of the accounts: registration (US-09), current user.
 */
export class AuthService {
  /** @type {import('../repositories/UserRepository.js').UserRepository} */
  #users;

  /** @type {import('./PasswordService.js').PasswordService} */
  #passwords;

  /** @type {() => Date} */
  #now;

  /**
   * @param {object} deps
   * @param {import('../repositories/UserRepository.js').UserRepository} deps.userRepository
   * @param {import('./PasswordService.js').PasswordService} deps.passwordService
   * @param {() => Date} [deps.now] Clock (replaced in tests).
   */
  constructor({ userRepository, passwordService, now = () => new Date() }) {
    this.#users = userRepository;
    this.#passwords = passwordService;
    this.#now = now;
  }

  /**
   * Creates a member account. The password is hashed with Argon2id; the date of acceptance of the
   * privacy policy is recorded. An administrator is never created this way (RG-15).
   *
   * @param {object} input Validated by `registerSchema`.
   * @param {string} input.email
   * @param {string} input.password
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   * @throws {ConflictError} `EMAIL_ALREADY_USED`
   */
  async register({ email, password }) {
    if (await this.#users.existsByEmail(email)) {
      throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
    }
    const passwordHash = await this.#passwords.hash(password);
    // The repository also refuses a duplicate (unique index): two simultaneous registrations cannot both succeed.
    return this.#users.create({ email, passwordHash, privacyAcceptedAt: this.#now(), role: 'member' });
  }

  /**
   * @param {number} userId
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser | null>} `null` if the account
   *   no longer exists.
   */
  async getUser(userId) {
    return this.#users.findById(userId);
  }
}
