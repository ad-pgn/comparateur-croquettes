'use client';

import Link from 'next/link';
import { useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import TextField from '@/components/ui/TextField/TextField';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { PASSWORD_RESET_MESSAGES, validateResetRequest } from '@/lib/validation/password-reset';
import styles from '../inscription/page.module.scss';

const FIELD_IDS = { email: 'oubli-email' };

/**
 * Reset request form (US-25). After sending, the same message is shown whether the address has an account or
 * not (RG-22): the form cannot be used to find out which addresses are registered.
 */
export default function ForgottenPasswordForm() {
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [sent, setSent] = useState(false);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);
    setSent(false);

    const clientErrors = validateResetRequest({ email });
    setErrors(clientErrors);
    setSubmitCount((count) => count + 1);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/auth/password-reset', { method: 'POST', body: { email } });
      setSent(true);
    } catch (error) {
      const result = toFormErrors(error, { fields: { email: PASSWORD_RESET_MESSAGES.email } });
      setErrors(result.fields);
      setFormError(result.form);
    } finally {
      setSubmitting(false);
    }
  };

  const summary = Object.entries(errors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {sent && <Alert variant="success">{PASSWORD_RESET_MESSAGES.requestSent}</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}
      <ErrorSummary errors={summary} submitCount={submitCount} />
      <p>
        Saisissez l’adresse e-mail de votre compte. Si elle correspond à un compte, vous recevrez un lien pour choisir
        un nouveau mot de passe.
      </p>
      <TextField
        id={FIELD_IDS.email}
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="email"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        error={errors.email}
        required
      />
      <Button type="submit" fullWidth loading={submitting} loadingLabel="Envoi…">
        Envoyer le lien
      </Button>
      <p className={styles.alternative}>
        <Link href="/connexion">Retour à la connexion</Link>
      </p>
    </form>
  );
}
