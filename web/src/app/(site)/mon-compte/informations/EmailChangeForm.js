'use client';

import { useId, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import TextField from '@/components/ui/TextField/TextField';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { ACCOUNT_MESSAGES, validateEmailChange } from '@/lib/validation/account';
import styles from './page.module.scss';

const FIELD_IDS = { email: 'nouvelle-adresse', currentPassword: 'mot-de-passe-actuel-adresse' };

/** French messages of the errors of the API. */
const API_MESSAGES = {
  fields: { email: ACCOUNT_MESSAGES.sameEmail, currentPassword: ACCOUNT_MESSAGES.currentPassword },
  codes: {
    INVALID_CURRENT_PASSWORD: { field: 'currentPassword', message: ACCOUNT_MESSAGES.invalidCurrentPassword },
    EMAIL_ALREADY_USED: { field: 'email', message: ACCOUNT_MESSAGES.emailAlreadyUsed },
  },
};

/**
 * Change of the email address (screen E6c, US-23): the new address and the current password (RG-21). After the
 * change, the address shown everywhere is the new one, and a message confirms it; the session is kept.
 */
export default function EmailChangeForm() {
  const { user, signIn } = useAuth();
  const titleId = useId();
  const [values, setValues] = useState({ email: '', currentPassword: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const update = (event) => {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);
    setDone(false);

    const clientErrors = validateEmailChange(values, user.email);
    setErrors(clientErrors);
    setSubmitCount((count) => count + 1);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiRequest('/me/email', {
        method: 'PUT',
        body: { email: values.email.trim(), currentPassword: values.currentPassword },
      });
      signIn(data);
      setValues({ email: '', currentPassword: '' });
      setDone(true);
    } catch (error) {
      const result = toFormErrors(error, API_MESSAGES);
      setErrors(result.fields);
      setFormError(result.form);
      setSubmitCount((count) => count + 1);
      // A wrong password is typed again: the field is emptied (the summary of the errors takes the focus).
      if (result.fields.currentPassword) {
        setValues((current) => ({ ...current, currentPassword: '' }));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const summary = Object.entries(errors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message }));

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <StatusMessage>{done ? ACCOUNT_MESSAGES.emailChanged : null}</StatusMessage>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 id={titleId} className={styles.cardTitle}>
          Adresse e-mail
        </h2>
        <p className={styles.current}>
          Adresse actuelle : <strong>{user.email}</strong>
        </p>
        {formError && <Alert variant="error">{formError}</Alert>}
        <ErrorSummary errors={summary} submitCount={submitCount} />
        <TextField
          id={FIELD_IDS.email}
          label="Nouvelle adresse e-mail"
          name="email"
          type="email"
          autoComplete="email"
          value={values.email}
          onChange={update}
          error={errors.email}
          required
        />
        <PasswordField
          id={FIELD_IDS.currentPassword}
          label="Mot de passe actuel"
          name="currentPassword"
          autoComplete="current-password"
          value={values.currentPassword}
          onChange={update}
          error={errors.currentPassword}
          required
        />
        <Button type="submit" fullWidth loading={submitting} loadingLabel="Enregistrement…">
          Enregistrer
        </Button>
      </form>
    </section>
  );
}
