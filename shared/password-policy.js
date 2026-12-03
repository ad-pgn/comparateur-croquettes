/**
 * Password rule RG-15 (docs/expression-des-besoins.md), shared by the API and the web application.
 *
 * Example 1 of the CNIL recommendation no. 2022-100 for a password used alone (80 bits of entropy):
 * at least 12 characters, with uppercase letters, lowercase letters, digits and special characters.
 * A maximum length prevents a huge password from slowing down the server while it is hashed.
 *
 * Each rule has a stable `id`, a `label` in French for the user interface and a `message` in English
 * for the API error responses (docs/api-contract.md).
 */

export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

/**
 * @typedef {object} PasswordRule
 * @property {string} id
 * @property {string} label Text shown in the forms (French).
 * @property {string} message Message of the API error (English).
 * @property {(password: string) => boolean} test
 */

/** Length in characters, counting an emoji or an accented letter as one character. */
const length = (password) => [...password].length;

/** @type {readonly PasswordRule[]} */
export const PASSWORD_RULES = Object.freeze([
  {
    id: 'min_length',
    label: `Au moins ${PASSWORD_MIN_LENGTH} caractères`,
    message: `Must contain at least ${PASSWORD_MIN_LENGTH} characters.`,
    test: (password) => length(password) >= PASSWORD_MIN_LENGTH,
  },
  {
    id: 'max_length',
    label: `Au plus ${PASSWORD_MAX_LENGTH} caractères`,
    message: `Must contain at most ${PASSWORD_MAX_LENGTH} characters.`,
    test: (password) => length(password) <= PASSWORD_MAX_LENGTH,
  },
  {
    id: 'uppercase',
    label: 'Une lettre majuscule',
    message: 'Must contain an uppercase letter.',
    test: (password) => /\p{Lu}/u.test(password),
  },
  {
    id: 'lowercase',
    label: 'Une lettre minuscule',
    message: 'Must contain a lowercase letter.',
    test: (password) => /\p{Ll}/u.test(password),
  },
  {
    id: 'digit',
    label: 'Un chiffre',
    message: 'Must contain a digit.',
    test: (password) => /\p{Nd}/u.test(password),
  },
  {
    id: 'special',
    label: 'Un caractère spécial (ponctuation, symbole ou espace)',
    message: 'Must contain a special character.',
    // Any character that is neither a letter nor a digit: punctuation, symbol, space…
    test: (password) => /[^\p{L}\p{N}]/u.test(password),
  },
]);

/**
 * Returns the rules that a password does not meet (an empty list means the password is valid).
 *
 * @param {string} password
 * @returns {PasswordRule[]}
 */
export function findUnmetPasswordRules(password) {
  return PASSWORD_RULES.filter((rule) => !rule.test(password));
}
