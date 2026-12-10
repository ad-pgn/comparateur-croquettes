import { BusinessRuleError, ExternalServiceError, NotFoundError } from '../errors/AppError.js';

/**
 * Sub-version of the API, pinned in the URL: the product schema changes between sub-versions
 * (docs/data-import.md, section 3).
 */
export const OPFF_API_VERSION = 'v3.5';

/** Identification required by Open Pet Food Facts: application, version and a contact (the repository). */
export const OPFF_USER_AGENT = 'comparateur-croquettes/0.1.0 (https://github.com/ad-pgn/comparateur-croquettes)';

/** Open Pet Food Facts allows 15 product reads per minute: the API keeps a margin. */
const MAX_CALLS_PER_MINUTE = 10;
const MINUTE_MS = 60 * 1000;

/**
 * @typedef {object} OpenPetFoodFactsResponse
 * @property {string} apiVersion Pinned sub-version used.
 * @property {string} requestUrl Exact URL called.
 * @property {object} payload Raw response, as received.
 */

/**
 * Reads a product of Open Pet Food Facts from its barcode (US-20).
 *
 * The call is made without `product_type=all`: Open Pet Food Facts then answers 404 for a barcode that it does not
 * know, and also for a product of another Open Food Facts database (food, cosmetics…), but with a different result
 * code. No redirection to another site is followed.
 *
 * Every problem becomes an error the administrator can understand; nothing is saved by the caller:
 * - unknown barcode: 404 `UNKNOWN_BARCODE`;
 * - not a pet food product: 422 `NOT_PET_FOOD`;
 * - too many calls (from this API, or refused by Open Pet Food Facts): 503 `OPFF_RATE_LIMITED`;
 * - no answer in time: 504 `OPFF_TIMEOUT`;
 * - network error, server error or unexpected answer: 502 `OPFF_UNAVAILABLE`.
 */
export class OpenPetFoodFactsClient {
  /** @type {string} */
  #baseUrl;

  /** @type {number} */
  #timeoutMs;

  /** @type {typeof fetch} */
  #fetch;

  /** @type {() => number} */
  #now;

  /** @type {number[]} Times of the calls of the last minute. */
  #recentCalls = [];

  /**
   * @param {object} [params]
   * @param {string} [params.baseUrl] Origin of the API.
   * @param {number} [params.timeoutMs] Time after which a call is given up.
   * @param {typeof fetch} [params.fetch] Replaced by recorded responses in the tests: they never call the API.
   * @param {() => number} [params.now] Current time in milliseconds (tests).
   */
  constructor({
    baseUrl = 'https://world.openpetfoodfacts.org',
    timeoutMs = 10000,
    fetch = globalThis.fetch,
    now = Date.now,
  } = {}) {
    this.#baseUrl = baseUrl;
    this.#timeoutMs = timeoutMs;
    this.#fetch = fetch;
    this.#now = now;
  }

  /**
   * @param {string} barcode Barcode already validated (digits and check digit).
   * @returns {Promise<OpenPetFoodFactsResponse>} A pet food product.
   * @throws {NotFoundError} Unknown barcode.
   * @throws {BusinessRuleError} Not a pet food product.
   * @throws {ExternalServiceError} Too many calls, no answer in time, or no usable answer.
   */
  async fetchProduct(barcode) {
    this.#reserveCall();
    const requestUrl = `${this.#baseUrl}/api/${OPFF_API_VERSION}/product/${encodeURIComponent(barcode)}`;

    let response;
    let body = null;
    try {
      response = await this.#fetch(requestUrl, {
        headers: { 'User-Agent': OPFF_USER_AGENT, Accept: 'application/json' },
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#timeoutMs),
      });
      if (response.status === 200 || response.status === 404) {
        body = await response.json();
      }
    } catch (error) {
      // AbortSignal.timeout() ends the call with a `TimeoutError`; otherwise: network error, or a body that is not JSON.
      if (error?.name === 'TimeoutError') {
        throw new ExternalServiceError('Open Pet Food Facts did not answer in time. Try again later.', {
          status: 504,
          code: 'OPFF_TIMEOUT',
        });
      }
      throw unavailable();
    }

    if (response.status === 429 || response.status === 503) {
      throw rateLimited();
    }
    if (response.status === 200 && String(body?.status).startsWith('success') && isObject(body.product)) {
      if (body.product.product_type !== 'petfood') {
        throw notPetFood();
      }
      return { apiVersion: OPFF_API_VERSION, requestUrl, payload: body };
    }
    if (response.status === 404) {
      if (body?.result?.id === 'product_found_with_a_different_product_type') {
        throw notPetFood();
      }
      if (body?.result?.id === 'product_not_found') {
        throw new NotFoundError('This barcode is unknown to Open Pet Food Facts.', 'UNKNOWN_BARCODE');
      }
    }
    throw unavailable();
  }

  /** Counts the call, or refuses it if the limit of the last minute is reached (no request is sent). */
  #reserveCall() {
    const now = this.#now();
    this.#recentCalls = this.#recentCalls.filter((time) => now - time < MINUTE_MS);
    if (this.#recentCalls.length >= MAX_CALLS_PER_MINUTE) {
      throw rateLimited();
    }
    this.#recentCalls.push(now);
  }
}

function isObject(value) {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function notPetFood() {
  return new BusinessRuleError('This barcode belongs to a product that is not pet food.', 'NOT_PET_FOOD');
}

function rateLimited() {
  return new ExternalServiceError('Too many requests to Open Pet Food Facts. Try again in a minute.', {
    status: 503,
    code: 'OPFF_RATE_LIMITED',
  });
}

function unavailable() {
  return new ExternalServiceError('Open Pet Food Facts is unavailable. Try again later.', {
    status: 502,
    code: 'OPFF_UNAVAILABLE',
  });
}
