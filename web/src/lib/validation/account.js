import { findUnmetPasswordRules } from '../password-policy.js';

/** Email address: something@something.extension (the API checks it again). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ACCOUNT_MESSAGES = Object.freeze({
  email: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
  sameEmail: 'Saisissez une adresse différente de votre adresse actuelle.',
  emailAlreadyUsed: 'Cette adresse e-mail est déjà utilisée par un autre compte.',
  currentPassword: 'Saisissez votre mot de passe actuel.',
  invalidCurrentPassword: 'Le mot de passe actuel est incorrect.',
  emailChanged: 'Votre adresse e-mail a été modifiée.',
  newPassword: 'Le mot de passe ne respecte pas les règles indiquées.',
  samePassword: 'Choisissez un mot de passe différent du mot de passe actuel.',
  newPasswordConfirmation: 'Les deux mots de passe ne sont pas identiques.',
  passwordChanged: 'Votre mot de passe a été modifié. Vos autres sessions ont été fermées.',
});

/**
 * Checks the change of the email address before sending it (US-23): a valid address, different from the current
 * one, and the current password (RG-21). The API checks everything again.
 *
 * @param {{ email: string, currentPassword: string }} values
 * @param {string} currentEmail Address of the account now.
 * @returns {Partial<Record<'email' | 'currentPassword', string>>} French message by invalid field.
 */
export function validateEmailChange({ email, currentPassword }, currentEmail) {
  const errors = {};
  const address = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(address)) {
    errors.email = ACCOUNT_MESSAGES.email;
  } else if (address === currentEmail) {
    errors.email = ACCOUNT_MESSAGES.sameEmail;
  }
  if (currentPassword === '') {
    errors.currentPassword = ACCOUNT_MESSAGES.currentPassword;
  }
  return errors;
}

/**
 * Checks the change of the password before sending it (US-24): the current password (RG-21), a new one meeting
 * RG-15 and different from it, typed twice in the same way. The API checks everything again.
 *
 * @param {{ currentPassword: string, newPassword: string, newPasswordConfirmation: string }} values
 * @returns {Partial<Record<'currentPassword' | 'newPassword' | 'newPasswordConfirmation', string>>}
 */
export function validatePasswordChange({ currentPassword, newPassword, newPasswordConfirmation }) {
  const errors = {};
  if (currentPassword === '') {
    errors.currentPassword = ACCOUNT_MESSAGES.currentPassword;
  }
  if (findUnmetPasswordRules(newPassword).length > 0) {
    errors.newPassword = ACCOUNT_MESSAGES.newPassword;
  } else if (newPassword === currentPassword) {
    errors.newPassword = ACCOUNT_MESSAGES.samePassword;
  }
  if (newPasswordConfirmation === '' || newPasswordConfirmation !== newPassword) {
    errors.newPasswordConfirmation = ACCOUNT_MESSAGES.newPasswordConfirmation;
  }
  return errors;
}
