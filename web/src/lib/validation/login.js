/** Email address: something@something.extension (the API checks it again). */
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LOGIN_MESSAGES = Object.freeze({
  email: 'Saisissez votre adresse e-mail, par exemple nom@exemple.fr.',
  password: 'Saisissez votre mot de passe.',
  invalidCredentials: 'Adresse e-mail ou mot de passe incorrect.',
});

/**
 * Checks the login form before sending it (US-10): both fields filled in. The password rule RG-15 is not
 * checked at login, since an older password may not meet it.
 *
 * @param {{ email: string, password: string }} values
 * @returns {Partial<Record<'email' | 'password', string>>} French message by invalid field.
 */
export function validateLogin({ email, password }) {
  const errors = {};
  if (!EMAIL_PATTERN.test(email.trim())) {
    errors.email = LOGIN_MESSAGES.email;
  }
  if (password === '') {
    errors.password = LOGIN_MESSAGES.password;
  }
  return errors;
}
