'use client';

import { useId, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { ACCOUNT_MESSAGES, validatePasswordChange } from '@/lib/validation/account';
import styles from './page.module.scss';

const FIELD_IDS = {
  currentPassword: 'mot-de-passe-actuel',
  newPassword: 'nouveau-mot-de-passe',
  newPasswordConfirmation: 'confirmation-nouveau-mot-de-passe',
};

const EMPTY = { currentPassword: '', newPassword: '', newPasswordConfirmation: '' };

/** French messages of the errors of the API. */
const API_MESSAGES = {
  fields: { currentPassword: ACCOUNT_MESSAGES.currentPassword, newPassword: ACCOUNT_MESSAGES.newPassword },
  codes: {
    INVALID_CURRENT_PASSWORD: { field: 'currentPassword', message: ACCOUNT_MESSAGES.invalidCurrentPassword },
  },
};

/**
 * Change of the password (screen E6c, US-24): the current password (RG-21), the new one with the RG-15 rules shown
 * while typing, and its confirmation. The API then gives the session a new id and closes the other sessions of the
 * member: the member stays logged in here.
 */
export default function PasswordChangeForm() {
  const titleId = useId();
  const [values, setValues] = useState(EMPTY);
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

    const clientErrors = validatePasswordChange(values);
    setErrors(clientErrors);
    setSubmitCount((count) => count + 1);
    if (Object.keys(clientErrors).length > 0) {
      return;
    }

    setSubmitting(true);
    try {
      await apiRequest('/me/password', {
        method: 'PUT',
        body: { currentPassword: values.currentPassword, newPassword: values.newPassword },
      });
      setValues(EMPTY);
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
      <StatusMessage>{done ? ACCOUNT_MESSAGES.passwordChanged : null}</StatusMessage>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 id={titleId} className={styles.cardTitle}>
          Mot de passe
        </h2>
        {formError && <Alert variant="error">{formError}</Alert>}
        <ErrorSummary errors={summary} submitCount={submitCount} />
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
        <PasswordField
          id={FIELD_IDS.newPassword}
          label="Nouveau mot de passe"
          name="newPassword"
          autoComplete="new-password"
          value={values.newPassword}
          onChange={update}
          error={errors.newPassword}
          showRules
          required
        />
        <PasswordField
          id={FIELD_IDS.newPasswordConfirmation}
          label="Confirmer le nouveau mot de passe"
          name="newPasswordConfirmation"
          autoComplete="new-password"
          value={values.newPasswordConfirmation}
          onChange={update}
          error={errors.newPasswordConfirmation}
          required
        />
        <Button type="submit" fullWidth loading={submitting} loadingLabel="Enregistrement…">
          Enregistrer
        </Button>
      </form>
    </section>
  );
}
