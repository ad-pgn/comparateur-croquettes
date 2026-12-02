/**
 * Single access point to the REST API (docs/architecture.md, section 6): every call goes through
 * `apiRequest`, so that the base URL, the JSON format and the error format are handled in one place.
 * Endpoints are added with the features (milestone M3).
 */

/**
 * Error answered by the API in the Problem Details format (RFC 9457, docs/api-contract.md).
 */
export class ApiError extends Error {
  /**
   * @param {object} problem
   * @param {number} problem.status HTTP status.
   * @param {string} problem.code Machine-readable code, e.g. `VALIDATION_ERROR`.
   * @param {string} [problem.title]
   * @param {string} [problem.detail]
   * @param {{ field: string, message: string }[]} [problem.errors] Invalid fields.
   */
  constructor({ status, code, title, detail, errors = [] }) {
    super(detail ?? title ?? `API request failed with status ${status}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.title = title;
    this.errors = errors;
  }
}

/**
 * Base URL of the API: relative in the browser (same origin), absolute on the Next.js server.
 *
 * @returns {string}
 */
export function getApiBaseUrl() {
  if (typeof window !== 'undefined') {
    return '';
  }
  return process.env.API_INTERNAL_URL ?? 'http://localhost:3001';
}

/**
 * Sends a request to the API and returns the decoded JSON body.
 *
 * @param {string} path Path under `/api`, e.g. `/health`.
 * @param {object} [options]
 * @param {'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'} [options.method]
 * @param {unknown} [options.body] Sent as JSON.
 * @param {AbortSignal} [options.signal]
 * @returns {Promise<any>} The response body, or `null` for a response without content (204).
 * @throws {ApiError} If the API answers with an error status.
 */
export async function apiRequest(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${getApiBaseUrl()}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    credentials: 'same-origin',
    signal,
  });

  const isJson = /json/.test(response.headers.get('content-type') ?? '');
  const payload = response.status === 204 || !isJson ? null : await response.json();

  if (!response.ok) {
    throw new ApiError(payload ?? { status: response.status, code: 'HTTP_ERROR' });
  }
  return payload;
}
