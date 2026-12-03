import argon2 from 'argon2';

/**
 * Argon2id settings: OWASP Password Storage Cheat Sheet, first recommended configuration
 * (19 MiB of memory, 2 iterations, 1 degree of parallelism).
 */
export const ARGON2_OPTIONS = Object.freeze({
  type: argon2.argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
});

/**
 * Hashes and verifies passwords with Argon2id. The password is never stored or logged:
 * only its hash, which contains the algorithm, the settings and a random salt.
 */
export class PasswordService {
  /** @type {typeof ARGON2_OPTIONS} */
  #options;

  /**
   * @param {object} [deps]
   * @param {typeof ARGON2_OPTIONS} [deps.options] Argon2 settings (tests may use lighter ones).
   */
  constructor({ options = ARGON2_OPTIONS } = {}) {
    this.#options = options;
  }

  /**
   * @param {string} password
   * @returns {Promise<string>} Hash in the PHC format, e.g. `$argon2id$v=19$m=19456,t=2,p=1$…`.
   */
  async hash(password) {
    return argon2.hash(password, this.#options);
  }

  /**
   * Checks a password against a stored hash. A malformed hash counts as a mismatch.
   *
   * @param {string} hash
   * @param {string} password
   * @returns {Promise<boolean>}
   */
  async verify(hash, password) {
    try {
      return await argon2.verify(hash, password);
    } catch {
      return false;
    }
  }

  /**
   * Tells whether a hash was made with older settings and should be replaced at the next login.
   *
   * @param {string} hash
   * @returns {boolean}
   */
  needsRehash(hash) {
    return argon2.needsRehash(hash, this.#options);
  }
}
