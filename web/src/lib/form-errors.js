import { ApiError } from './api-client.js';

/** Message shown when the API cannot be reached. */
export const NETWORK_ERROR_MESSAGE = 'Le serveur ne répond pas. Vérifiez votre connexion puis réessayez.';

/** Message shown for an error without a more precise message. */
export const GENERIC_ERROR_MESSAGE = 'Une erreur est survenue. Réessayez dans quelques instants.';

/**
 * @typedef {object} FormMessages French messages of a form.
 * @property {Record<string, string>} [fields] Message for an invalid field (`VALIDATION_ERROR`), by field name.
 * @property {Record<string, { field?: string, message?: string, fields?: Record<string, string> }>} [codes]
 *   Message for an API error code (e.g. `EMAIL_ALREADY_USED`), shown under a field when `field` is given, at the
 *   top of the form otherwise. With `fields`, the message depends on the field named by the API in `errors`
 *   (e.g. `ALREADY_EXISTS` for the code or the name of a constituent).
 */

/**
 * @typedef {object} FormErrors
 * @property {Record<string, string>} fields Error message by field name (one per field).
 * @property {string | null} form Error that concerns the whole form.
 */

/**
 * Converts the error of an API call into French messages for a form: under each field concerned,
 * or for the whole form. The API answers in English (docs/api-contract.md); the interface only shows
 * French messages, chosen by the form for each field or error code.
 *
 * @param {unknown} error Error thrown by `apiRequest` (or by `fetch` when the server cannot be reached).
 * @param {FormMessages} [messages]
 * @returns {FormErrors}
 */
export function toFormErrors(error, { fields = {}, codes = {} } = {}) {
  if (!(error instanceof ApiError)) {
    // fetch() throws a TypeError when the server cannot be reached.
    return { fields: {}, form: error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE };
  }

  const known = codes[error.code];
  if (known?.fields) {
    const result = {};
    for (const { field } of error.errors) {
      if (known.fields[field]) {
        result[field] ??= known.fields[field];
      }
    }
    if (Object.keys(result).length > 0) {
      return { fields: result, form: null };
    }
  }
  if (known?.message) {
    return known.field ? { fields: { [known.field]: known.message }, form: null } : { fields: {}, form: known.message };
  }

  if (error.code === 'VALIDATION_ERROR' && error.errors.length > 0) {
    const result = {};
    for (const { field } of error.errors) {
      // Only the first error of each field is shown; the form already checks the details while typing.
      result[field] ??= fields[field] ?? 'Ce champ n’est pas valide.';
    }
    return { fields: result, form: null };
  }

  if (error.status === 429) {
    return { fields: {}, form: 'Trop de tentatives. Patientez quelques minutes avant de réessayer.' };
  }
  return { fields: {}, form: GENERIC_ERROR_MESSAGE };
}
