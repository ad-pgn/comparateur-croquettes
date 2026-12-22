import { ConflictError, InvalidCurrentPasswordError, UnauthorizedError, ValidationError } from '../errors/AppError.js';

/** Same answer whether the address is unknown or the password wrong: it does not reveal which accounts exist. */
const invalidCredentials = () => new UnauthorizedError('Invalid email address or password.', 'INVALID_CREDENTIALS');

/**
 * Business rules of the accounts: registration (US-09), login (US-10), current user, change of the email address
 * (US-23) and of the password (US-24), deletion of the account (US-14).
 */
export class AuthService {
  /** @type {import('../repositories/UserRepository.js').UserRepository} */
  #users;

  /** @type {import('./PasswordService.js').PasswordService} */
  #passwords;

  /** @type {() => Date} */
  #now;

  /** @type {Promise<string> | undefined} Hash checked when the address is unknown (see `authenticate`). */
  #dummyHash;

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
    return this.#createAccount({ email, password, role: 'member' });
  }

  /**
   * Creates an administrator account. Only used by the `npm run admin:create` command, run on the server: no route
   * of the API creates an administrator (RG-15).
   *
   * @param {object} input Validated by `adminAccountSchema`.
   * @param {string} input.email
   * @param {string} input.password
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   * @throws {ConflictError} `EMAIL_ALREADY_USED`
   */
  async createAdministrator({ email, password }) {
    return this.#createAccount({ email, password, role: 'admin' });
  }

  /**
   * @param {{ email: string, password: string, role: 'member' | 'admin' }} account
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   */
  async #createAccount({ email, password, role }) {
    if (await this.#users.existsByEmail(email)) {
      throw new ConflictError('An account already exists with this email address.', 'EMAIL_ALREADY_USED');
    }
    const passwordHash = await this.#passwords.hash(password);
    // The repository also refuses a duplicate (unique index): two simultaneous creations cannot both succeed.
    const now = this.#now();
    // A member is logged in by the registration (issue #134); an administrator logs in later.
    return this.#users.create({
      email,
      passwordHash,
      privacyAcceptedAt: now,
      lastLoginAt: role === 'member' ? now : null,
      role,
    });
  }

  /**
   * Checks the credentials typed at login (US-10), and records the date of a successful login (issue #134).
   *
   * An unknown address and a wrong password give the same error, in about the same time: a hash is checked
   * in both cases, so that the response time does not reveal whether the address has an account. A hash made
   * with older settings is replaced, since the password is known at this moment.
   *
   * @param {object} input Validated by `loginSchema`.
   * @param {string} input.email
   * @param {string} input.password
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   * @throws {UnauthorizedError} `INVALID_CREDENTIALS`
   */
  async authenticate({ email, password }) {
    const user = await this.#users.findByEmailWithPasswordHash(email);
    if (!user) {
      this.#dummyHash ??= this.#passwords.hash('unused-password-to-equalise-response-time');
      await this.#passwords.verify(await this.#dummyHash, password);
      throw invalidCredentials();
    }

    if (!(await this.#passwords.verify(user.passwordHash, password))) {
      throw invalidCredentials();
    }

    if (this.#passwords.needsRehash(user.passwordHash)) {
      await this.#users.updatePasswordHash(user.id, await this.#passwords.hash(password));
    }
    // Keeps the account from the deletion of the accounts left unused (issue #134).
    await this.#users.recordLogin(user.id, this.#now());
    return { id: user.id, email: user.email, role: user.role };
  }

  /**
   * @param {number} userId
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser | null>} `null` if the account
   *   no longer exists.
   */
  async getUser(userId) {
    return this.#users.findById(userId);
  }

  /**
   * Changes the email address of a member (US-23). The current password is checked first (RG-21): without it,
   * nobody can learn whether an address has an account here.
   *
   * @param {number} userId Member of the session.
   * @param {object} input Validated by `emailChangeSchema`.
   * @param {string} input.email New address, normalised.
   * @param {string} input.currentPassword
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   * @throws {InvalidCurrentPasswordError} Wrong current password.
   * @throws {ValidationError} Same address as now.
   * @throws {ConflictError} `EMAIL_ALREADY_USED`
   */
  async changeEmail(userId, { email, currentPassword }) {
    const user = await this.#users.findByIdWithPasswordHash(userId);
    if (!user || !(await this.#passwords.verify(user.passwordHash, currentPassword))) {
      throw new InvalidCurrentPasswordError();
    }
    if (email === user.email) {
      throw new ValidationError('Some fields are invalid.', [
        { field: 'email', message: 'Must be different from the current address.' },
      ]);
    }
    // The repository refuses an address of another account (unique index), even for two changes at the same time.
    await this.#users.updateEmail(user.id, email);
    return { id: user.id, email, role: user.role };
  }

  /**
   * Changes the password of a member (US-24). The current password is checked first (RG-21); the new one meets
   * RG-15 (checked by `passwordChangeSchema`) and must differ from it. The sessions are handled by the controller.
   *
   * @param {number} userId Member of the session.
   * @param {object} input Validated by `passwordChangeSchema`.
   * @param {string} input.currentPassword
   * @param {string} input.newPassword
   * @returns {Promise<import('../repositories/UserRepository.js').PublicUser>}
   * @throws {InvalidCurrentPasswordError} Wrong current password.
   * @throws {ValidationError} New password identical to the current one.
   */
  async changePassword(userId, { currentPassword, newPassword }) {
    const user = await this.#users.findByIdWithPasswordHash(userId);
    if (!user || !(await this.#passwords.verify(user.passwordHash, currentPassword))) {
      throw new InvalidCurrentPasswordError();
    }
    if (newPassword === currentPassword) {
      throw new ValidationError('Some fields are invalid.', [
        { field: 'newPassword', message: 'Must be different from the current password.' },
      ]);
    }
    await this.#users.updatePasswordHash(user.id, await this.#passwords.hash(newPassword));
    return { id: user.id, email: user.email, role: user.role };
  }

  /**
   * Deletes the account of a member (US-14, RG-17), after the confirmation with the current password: a session
   * left open on a shared computer is not enough to erase an account. Favourites, saved comparisons, sessions and
   * reset tokens are deleted with it by the database.
   *
   * @param {number} userId Member of the session.
   * @param {{ currentPassword: string }} input Validated by `accountDeletionSchema`.
   * @throws {InvalidCurrentPasswordError} Wrong password.
   */
  async deleteAccount(userId, { currentPassword }) {
    const user = await this.#users.findByIdWithPasswordHash(userId);
    if (!user || !(await this.#passwords.verify(user.passwordHash, currentPassword))) {
      throw new InvalidCurrentPasswordError();
    }
    await this.#users.deleteById(user.id);
  }
}
