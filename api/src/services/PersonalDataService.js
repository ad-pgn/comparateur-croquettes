import { appLink } from '../email/templates.js';
import { NotFoundError } from '../errors/AppError.js';
import { searchCriteriaSchema } from '../validation/members.js';

/** Kinds of items that a saved search refers to by id, with the criterion that holds their ids. */
const ID_CRITERIA = {
  brand: 'brand',
  productLine: 'productLine',
  lifeStage: 'lifeStage',
  bodySize: 'bodySize',
  need: 'need',
  ingredient: 'excludeIngredients',
  additive: 'excludeAdditives',
};

/** Names of the lists in the file, by kind. */
const LIST_NAMES = {
  brand: 'brands',
  productLine: 'productLines',
  lifeStage: 'lifeStages',
  bodySize: 'bodySizes',
  need: 'specificNeeds',
  ingredient: 'excludedIngredients',
  additive: 'excludedAdditives',
};

/**
 * Export of the personal data of a member (US-C5, right to data portability, article 20 of the GDPR): every piece of
 * data linked to the account, in a structured JSON document. Left out: the password hash, the sessions, the reset
 * tokens and the internal ids of the database; a saved search gives the names of its filters, not their ids.
 */
export class PersonalDataService {
  /** @type {object} */
  #deps;

  /**
   * @param {object} deps
   * @param {import('../repositories/PersonalDataRepository.js').PersonalDataRepository} deps.personalDataRepository
   * @param {import('../repositories/FavoriteRepository.js').FavoriteRepository} deps.favoriteRepository
   * @param {import('../repositories/ComparisonRepository.js').ComparisonRepository} deps.comparisonRepository
   * @param {import('../repositories/SavedSearchRepository.js').SavedSearchRepository} deps.savedSearchRepository
   * @param {string} deps.appOrigin Origin of the web application, for the addresses of the product pages.
   * @param {() => Date} [deps.now]
   */
  constructor({ now = () => new Date(), ...deps }) {
    this.#deps = { ...deps, now };
  }

  /**
   * Personal data of the member, as one document.
   *
   * @param {number} userAccountId
   * @throws {NotFoundError} The account no longer exists (deleted since the session was opened).
   */
  async export(userAccountId) {
    const { personalDataRepository, favoriteRepository, comparisonRepository, savedSearchRepository } = this.#deps;
    const [account, favorites, comparisons, searches] = await Promise.all([
      personalDataRepository.account(userAccountId),
      favoriteRepository.listOf(userAccountId),
      comparisonRepository.listOf(userAccountId),
      savedSearchRepository.listOf(userAccountId),
    ]);
    if (!account) {
      throw new NotFoundError('This account does not exist.');
    }

    return {
      exportedAt: this.#deps.now().toISOString(),
      service: { name: 'comparateur-croquettes', url: this.#deps.appOrigin },
      account: {
        email: account.email,
        role: account.role,
        createdAt: account.createdAt.toISOString(),
        privacyAcceptedAt: account.privacyAcceptedAt.toISOString(),
        lastLoginAt: account.lastLoginAt?.toISOString() ?? null,
      },
      favorites: favorites.map(({ addedAt, product }) => ({
        ...this.#product(product),
        addedAt: addedAt.toISOString(),
      })),
      comparisons: comparisons.map(({ name, createdAt, items }) => ({
        name,
        savedAt: createdAt.toISOString(),
        products: items.map(({ product }) => this.#product(product)),
      })),
      savedSearches: await this.#searches(searches),
    };
  }

  /**
   * A product as the member saw it: a product archived (or no longer published) since then is flagged as withdrawn
   * (RG-11), without address, since its page is no longer shown.
   */
  #product({ slug, name, status, productLine }) {
    const withdrawn = status !== 'published';
    return {
      product: name,
      brand: productLine.brand.name,
      productLine: productLine.name,
      url: withdrawn ? null : appLink(this.#deps.appOrigin, `/croquettes/${slug}`),
      withdrawn,
    };
  }

  /** Saved searches, with criteria that can be read without the database. */
  async #searches(searches) {
    const parsed = searches.map((search) => ({ search, criteria: parseCriteria(search.criteria) }));
    const ids = Object.fromEntries(
      Object.entries(ID_CRITERIA).map(([kind, key]) => [
        kind,
        [...new Set(parsed.flatMap(({ criteria }) => criteria[key] ?? []))],
      ]),
    );
    const [names, constituents] = await Promise.all([
      this.#deps.personalDataRepository.namesOf(ids),
      this.#deps.personalDataRepository.constituents(),
    ]);
    return parsed.map(({ search, criteria }) => ({
      name: search.name,
      savedAt: search.createdAt.toISOString(),
      criteria: readableCriteria(criteria, names, constituents),
    }));
  }
}

/**
 * Criteria of a saved search, checked again with the schema of the search: ids as numbers, ranges as objects. Saved
 * criteria have been checked before saving; if a later version of the search no longer accepts some of them, they are
 * left out of the file.
 */
function parseCriteria(criteria) {
  const result = searchCriteriaSchema.safeParse(criteria);
  return result.success ? result.data : {};
}

/**
 * Criteria written with names: `{ text: 'saumon', lifeStages: ['Adulte'], excludedIngredients: ['Poulet'] }`. Only
 * the criteria of the search are written; an item that no longer exists is left out.
 */
function readableCriteria(criteria, names, constituents) {
  const readable = {};
  if (criteria.q) {
    readable.text = criteria.q;
  }
  for (const [kind, key] of Object.entries(ID_CRITERIA)) {
    const known = (criteria[key] ?? []).filter((id) => names[kind].has(id)).map((id) => names[kind].get(id));
    if (known.length > 0) {
      readable[LIST_NAMES[kind]] = known;
    }
  }
  if (criteria.grainFree) {
    readable.grainFree = true;
  }
  if (criteria.excludeFunctionalGroups) {
    readable.excludedFunctionalGroups = criteria.excludeFunctionalGroups;
  }
  const ranges = (criteria.range ?? [])
    .filter(({ code }) => constituents.has(code))
    .map(({ code, min, max }) => ({
      constituent: constituents.get(code).name,
      min,
      max,
      unit: constituents.get(code).unit,
    }));
  if (ranges.length > 0) {
    readable.ranges = ranges;
  }
  if (criteria.maxPricePerKg !== undefined) {
    readable.maxPricePerKg = criteria.maxPricePerKg;
  }
  readable.sort = criteria.sort;
  return readable;
}

/**
 * Name of the file: `mes-donnees-comparateur-croquettes-2026-12-15.json`, with the day of the export in France.
 *
 * @param {string} exportedAt ISO date and time of the export.
 */
export function exportFileName(exportedAt) {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(exportedAt));
  return `mes-donnees-comparateur-croquettes-${day}.json`;
}
