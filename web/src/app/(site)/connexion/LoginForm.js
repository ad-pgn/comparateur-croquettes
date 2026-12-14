'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import TextField from '@/components/ui/TextField/TextField';
import { apiRequest } from '@/lib/api-client';
import { FAVORITE_PARAM, readFavoriteParam } from '@/lib/favorites';
import { toFormErrors } from '@/lib/form-errors';
import { safeReturnPath } from '@/lib/safe-return-path';
import { LOGIN_MESSAGES, validateLogin } from '@/lib/validation/login';
import { PASSWORD_RESET_MESSAGES } from '@/lib/validation/password-reset';
import styles from '../inscription/page.module.scss';

const FIELD_IDS = { email: 'connexion-email', password: 'connexion-mot-de-passe' };

/** French messages for the errors returned by the API. */
const API_MESSAGES = {
  fields: { email: LOGIN_MESSAGES.email, password: LOGIN_MESSAGES.password },
  codes: { INVALID_CREDENTIALS: { message: LOGIN_MESSAGES.invalidCredentials } },
};

/**
 * Adds the product chosen before the login to the favourites (US-11). A failure (product archived meanwhile) does
 * not stop the login: the member still comes back to the page.
 *
 * @param {number} productId
 */
async function addFavoriteAfterLogin(productId) {
  try {
    await apiRequest(`/me/favorites/${productId}`, { method: 'PUT' });
  } catch {
    // The « Favori » button of the page shows the real state.
  }
}

/**
 * Login form (US-10). Wrong credentials give a single generic message, which does not tell whether the
 * address has an account. After login, the member goes back to the page given by `?retour=` when it is a
 * page of the site, to the member area otherwise. With `?favori=12`, the product is added to the favourites first.
 */
export default function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { status, signIn } = useAuth();
  const target = safeReturnPath(searchParams.get('retour'));
  // Product to add to the favourites after the login (« Favori » clicked by a visitor, US-11).
  const favorite = readFavoriteParam(searchParams.get(FAVORITE_PARAM));
  // Arrival after a password reset (US-25).
  const passwordChanged = searchParams.get('motDePasse') === 'modifie';

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in: no need to log in again.
  useEffect(() => {
    if (status === 'authenticated') {
      router.replace(target);
    }
  }, [status, router, target]);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);

    const clientErrors = validateLogin(values);
    setErrors(clientErrors);
    setSubmitCount((count) => count + 1);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiRequest('/auth/login', { method: 'POST', body: values });
      if (favorite && data.role === 'member') {
        await addFavoriteAfterLogin(favorite);
      }
      signIn(data);
      router.replace(target);
    } catch (error) {
      const result = toFormErrors(error, API_MESSAGES);
      setErrors(result.fields);
      setFormError(result.form);
      setSubmitting(false);
    }
  };

  const summary = Object.entries(errors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {passwordChanged && !formError && <Alert variant="success">{PASSWORD_RESET_MESSAGES.passwordChanged}</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}
      <ErrorSummary errors={summary} submitCount={submitCount} />
      <TextField
        id={FIELD_IDS.email}
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="username"
        value={values.email}
        onChange={update}
        error={errors.email}
        required
      />
      <PasswordField
        id={FIELD_IDS.password}
        label="Mot de passe"
        name="password"
        autoComplete="current-password"
        value={values.password}
        onChange={update}
        error={errors.password}
        required
      />
      <p className={styles.forgotten}>
        <Link href="/mot-de-passe-oublie">Mot de passe oublié ?</Link>
      </p>
      <Button type="submit" fullWidth loading={submitting} loadingLabel="Connexion…">
        Se connecter
      </Button>
      <p className={styles.alternative}>
        Pas encore de compte ? <Link href="/inscription">Créer un compte</Link>
      </p>
    </form>
  );
}
