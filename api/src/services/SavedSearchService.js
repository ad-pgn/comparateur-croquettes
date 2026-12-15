import { ConflictError, NotFoundError } from '../errors/AppError.js';

/** Most searches a member can keep (US-C1): enough for several dogs, without filling the database. */
export const SAVED_SEARCH_MAX = 20;

/**
 * Searches saved by a member (US-C1). Only the criteria are kept, never the results: running a search again gives
 * the products published on that day. The member is always the one of the session: a search of another member is
 * unknown (404), its existence is not revealed.
 */
export class SavedSearchService {
  /** @type {import('../repositories/SavedSearchRepository.js').SavedSearchRepository} */
  #searches;

  /**
   * @param {object} deps
   * @param {import('../repositories/SavedSearchRepository.js').SavedSearchRepository} deps.savedSearchRepository
   */
  constructor({ savedSearchRepository }) {
    this.#searches = savedSearchRepository;
  }

  /**
   * Saves a search under a name.
   *
   * @param {number} userAccountId
   * @param {{ name: string, criteria: object }} search Validated: name of 1 to 100 characters, criteria of
   *   `GET /api/products`.
   * @throws {ConflictError} `SAVED_SEARCH_LIMIT`: the member already has {@link SAVED_SEARCH_MAX} searches.
   */
  async create(userAccountId, search) {
    const saved = await this.#searches.createWithin(userAccountId, search, SAVED_SEARCH_MAX);
    if (!saved) {
      throw new ConflictError(
        `A member can keep at most ${SAVED_SEARCH_MAX} searches: delete one first.`,
        'SAVED_SEARCH_LIMIT',
      );
    }
    return toSearch(saved);
  }

  /**
   * Searches of the member, the most recent first.
   *
   * @param {number} userAccountId
   */
  async list(userAccountId) {
    return (await this.#searches.listOf(userAccountId)).map(toSearch);
  }

  /**
   * Deletes a search of the member.
   *
   * @param {number} userAccountId
   * @param {number} id
   * @throws {NotFoundError} No search of this member has this id.
   */
  async remove(userAccountId, id) {
    if (!(await this.#searches.remove(userAccountId, id))) {
      throw new NotFoundError('This search does not exist.');
    }
  }
}

/** Answer of the API for a saved search. */
function toSearch({ id, name, criteria, createdAt }) {
  return { id, name, criteria, createdAt: createdAt.toISOString() };
}
