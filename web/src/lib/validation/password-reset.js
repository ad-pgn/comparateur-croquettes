import { findUnmetPasswordRules } from '../password-policy.js';

/** Email address: something@something.extension (the API checks it again). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const PASSWORD_RESET_MESSAGES = Object.freeze({
  email: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
  requestSent:
    'Si un compte existe pour cette adresse, un e-mail contenant un lien de réinitialisation vient d’être envoyé. Ce lien est valable 1 heure.',
  password: 'Le mot de passe ne respecte pas les règles indiquées.',
  passwordConfirmation: 'Les deux mots de passe ne sont pas identiques.',
  invalidLink: 'Ce lien n’est plus valable.',
  passwordChanged: 'Votre mot de passe a été modifié. Vous pouvez vous connecter.',
});

/**
 * Checks the reset request form (screen E5c) before sending it.
 *
 * @param {{ email: string }} values
 * @returns {Partial<Record<'email', string>>}
 */
export function validateResetRequest({ email }) {
  return EMAIL_PATTERN.test(email.trim()) ? {} : { email: PASSWORD_RESET_MESSAGES.email };
}

/**
 * Checks the new password form (screen E5d): rule RG-15, typed twice in the same way.
 *
 * @param {{ password: string, passwordConfirmation: string }} values
 * @returns {Partial<Record<'password' | 'passwordConfirmation', string>>}
 */
export function validateNewPassword({ password, passwordConfirmation }) {
  const errors = {};
  if (findUnmetPasswordRules(password).length > 0) {
    errors.password = PASSWORD_RESET_MESSAGES.password;
  }
  if (passwordConfirmation === '' || passwordConfirmation !== password) {
    errors.passwordConfirmation = PASSWORD_RESET_MESSAGES.passwordConfirmation;
  }
  return errors;
}

/**
 * Reads the token placed after `#jeton=` in the address of the page. This part of an address is never sent
 * to a server, nor to other sites in the `Referer` header.
 *
 * @param {string} hash Value of `window.location.hash`, e.g. `#jeton=abc`.
 * @returns {string | null}
 */
export function readResetToken(hash) {
  const token = new URLSearchParams(hash.replace(/^#/, '')).get('jeton');
  return token && /^[\w-]+$/.test(token) ? token : null;
}
