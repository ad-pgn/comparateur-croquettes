'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { PASSWORD_RESET_MESSAGES, readResetToken, validateNewPassword } from '@/lib/validation/password-reset';
import styles from '../inscription/page.module.scss';

const FIELD_IDS = { password: 'nouveau-mot-de-passe', passwordConfirmation: 'nouveau-mot-de-passe-confirmation' };

/**
 * New password form (US-25). The token is read in the address (after `#jeton=`), then removed from it, so that it
 * does not stay in the history of the browser. The link is checked as soon as the page opens: an invalid, expired or
 * used link shows a message offering a new request, without the form; after the reset, every session of the member is closed and the login page confirms the change.
 */
export default function NewPasswordForm() {
  const router = useRouter();
  const { markSignedOut } = useAuth();
  // Rendered in the browser only (see NewPasswordFormLoader): the address can be read at once.
  const [token] = useState(() => readResetToken(window.location.hash));
  // 'checking' while the API checks the link, then 'valid' or 'invalid'.
  const [linkStatus, setLinkStatus] = useState(token ? 'checking' : 'invalid');
  const [values, setValues] = useState({ password: '', passwordConfirmation: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // The token is removed from the address bar and from the history of the browser.
  useEffect(() => {
    window.history.replaceState(null, '', window.location.pathname);
  }, []);

  // The link is checked as soon as the page opens, so that the member does not fill in the form for nothing.
  // It is checked again when the form is sent (it may expire in between).
  useEffect(() => {
    if (!token) {
      return undefined;
    }
    const controller = new AbortController();
    apiRequest('/auth/password-reset/verify', { method: 'POST', body: { token }, signal: controller.signal })
      .then(() => setLinkStatus('valid'))
      .catch((error) => {
        if (error.name === 'AbortError') {
          return;
        }
        // Another error (server unreachable…): the form stays available, the sending will tell.
        setLinkStatus(error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN' ? 'invalid' : 'valid');
      });
    return () => controller.abort();
  }, [token]);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);

    const clientErrors = validateNewPassword(values);
    setErrors(clientErrors);
    setSubmitCount((count) => count + 1);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/password-reset/confirm', { method: 'POST', body: { token, password: values.password } });
      markSignedOut();
      router.replace('/connexion?motDePasse=modifie');
    } catch (error) {
      if (error instanceof ApiError && error.code === 'INVALID_RESET_TOKEN') {
        setLinkStatus('invalid');
      } else {
        const result = toFormErrors(error, { fields: { password: PASSWORD_RESET_MESSAGES.password } });
        setErrors(result.fields);
        setFormError(result.form);
      }
      setSubmitting(false);
    }
  };

  if (linkStatus === 'checking') {
    return <p role="status">Vérification du lien…</p>;
  }

  if (linkStatus === 'invalid') {
    return (
      <Alert variant="warning">
        {PASSWORD_RESET_MESSAGES.invalidLink} <Link href="/mot-de-passe-oublie">Faire une nouvelle demande</Link>
      </Alert>
    );
  }

  const summary = Object.entries(errors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {formError && <Alert variant="error">{formError}</Alert>}
      <ErrorSummary errors={summary} submitCount={submitCount} />
      <PasswordField
        id={FIELD_IDS.password}
        label="Nouveau mot de passe"
        name="password"
        autoComplete="new-password"
        value={values.password}
        onChange={update}
        error={errors.password}
        showRules
        required
      />
      <PasswordField
        id={FIELD_IDS.passwordConfirmation}
        label="Confirmer le nouveau mot de passe"
        name="passwordConfirmation"
        autoComplete="new-password"
        value={values.passwordConfirmation}
        onChange={update}
        error={errors.passwordConfirmation}
        required
      />
      <Button type="submit" fullWidth loading={submitting} loadingLabel="Enregistrement…">
        Enregistrer le nouveau mot de passe
      </Button>
    </form>
  );
}
