/** A member account without login for this many years is deleted (privacy policy, US-22; ENF-02). */
export const INACTIVITY_YEARS = 3;

/**
 * Date before which a member account counts as left unused: the same day, {@link INACTIVITY_YEARS} years earlier.
 *
 * @param {Date} now
 */
export function inactivityCutoff(now) {
  const cutoff = new Date(now);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - INACTIVITY_YEARS);
  return cutoff;
}

/**
 * Deletion of the member accounts left unused (issue #134): the data of a member is not kept without limit. Run by
 * the `npm run accounts:purge` command, on a schedule in production. Administrator accounts are never deleted.
 */
export class AccountPurgeService {
  /** @type {import('../repositories/UserRepository.js').UserRepository} */
  #users;

  /** @type {() => Date} */
  #now;

  /**
   * @param {object} deps
   * @param {import('../repositories/UserRepository.js').UserRepository} deps.userRepository
   * @param {() => Date} [deps.now]
   */
  constructor({ userRepository, now = () => new Date() }) {
    this.#users = userRepository;
    this.#now = now;
  }

  /**
   * Deletes the member accounts without login since the cutoff date, or only counts them.
   *
   * @param {{ dryRun?: boolean }} [options] `dryRun`: count only, delete nothing.
   * @returns {Promise<{ before: Date, count: number, dryRun: boolean }>}
   */
  async purge({ dryRun = false } = {}) {
    const before = inactivityCutoff(this.#now());
    const count = dryRun
      ? await this.#users.countInactiveMembers(before)
      : await this.#users.deleteInactiveMembers(before);
    return { before, count, dryRun };
  }
}
