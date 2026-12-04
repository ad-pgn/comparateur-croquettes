import { findUnmetPasswordRules } from '../password-policy.js';

/** Email address: something@something.extension (the API checks it again). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const REGISTRATION_MESSAGES = Object.freeze({
  email: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
  password: 'Le mot de passe ne respecte pas les règles indiquées.',
  passwordConfirmation: 'Les deux mots de passe ne sont pas identiques.',
  privacyAccepted: 'Vous devez avoir pris connaissance de la politique de confidentialité.',
  emailAlreadyUsed: 'Cette adresse e-mail est déjà utilisée. Connectez-vous ou utilisez une autre adresse.',
});

/**
 * @typedef {object} RegistrationValues
 * @property {string} email
 * @property {string} password
 * @property {string} passwordConfirmation
 * @property {boolean} privacyAccepted
 */

/**
 * Checks the registration form before sending it (US-09), with the same password rule as the API.
 * The API checks everything again: this check only gives an immediate answer.
 *
 * @param {RegistrationValues} values
 * @returns {Partial<Record<keyof RegistrationValues, string>>} French message by invalid field.
 */
export function validateRegistration({ email, password, passwordConfirmation, privacyAccepted }) {
  const errors = {};
  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = REGISTRATION_MESSAGES.email;
  }
  if (findUnmetPasswordRules(password).length > 0) {
    errors.password = REGISTRATION_MESSAGES.password;
  }
  if (passwordConfirmation !== password || passwordConfirmation === '') {
    errors.passwordConfirmation = REGISTRATION_MESSAGES.passwordConfirmation;
  }
  if (!privacyAccepted) {
    errors.privacyAccepted = REGISTRATION_MESSAGES.privacyAccepted;
  }
  return errors;
}
