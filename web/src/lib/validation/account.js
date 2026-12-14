/** Email address: something@something.extension (the API checks it again). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const ACCOUNT_MESSAGES = Object.freeze({
  email: 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.',
  sameEmail: 'Saisissez une adresse différente de votre adresse actuelle.',
  emailAlreadyUsed: 'Cette adresse e-mail est déjà utilisée par un autre compte.',
  currentPassword: 'Saisissez votre mot de passe actuel.',
  invalidCurrentPassword: 'Le mot de passe actuel est incorrect.',
  emailChanged: 'Votre adresse e-mail a été modifiée.',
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
