'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import TextField from '@/components/ui/TextField/TextField';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { REGISTRATION_MESSAGES, validateRegistration } from '@/lib/validation/registration';
import styles from './page.module.scss';

/** Id of the input of each field, used by the error summary to move the focus. */
const FIELD_IDS = {
  email: 'inscription-email',
  password: 'inscription-mot-de-passe',
  passwordConfirmation: 'inscription-confirmation',
  privacyAccepted: 'inscription-confidentialite',
};

/** French messages for the errors returned by the API. */
const API_MESSAGES = {
  fields: {
    email: REGISTRATION_MESSAGES.email,
    password: REGISTRATION_MESSAGES.password,
    privacyAccepted: REGISTRATION_MESSAGES.privacyAccepted,
  },
  codes: { EMAIL_ALREADY_USED: { field: 'email', message: REGISTRATION_MESSAGES.emailAlreadyUsed } },
};

/**
 * Registration form (US-09). The fields are checked before sending, then by the API; errors are shown
 * next to the fields and in a summary, without clearing what was typed. Once the account is created,
 * the member is logged in and goes to the member area.
 */
export default function RegisterForm() {
  const router = useRouter();
  const { status, signIn } = useAuth();
  const [values, setValues] = useState({ email: '', password: '', passwordConfirmation: '', privacyAccepted: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [submitCount, setSubmitCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  // Already logged in: no account to create.
  useEffect(() => {
    if (status === 'authenticated' && !submitting) {
      router.replace('/mon-compte');
    }
  }, [status, submitting, router]);

  const update = (event) => {
    const { name, type, checked, value } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const submit = async (event) => {
    event.preventDefault();
    setFormError(null);

    const clientErrors = validateRegistration(values);
    setErrors(clientErrors);
    if (Object.keys(clientErrors).length > 0) {
      setSubmitCount((count) => count + 1);
      return;
    }

    setSubmitting(true);
    try {
      const { data } = await apiRequest('/auth/register', {
        method: 'POST',
        body: { email: values.email, password: values.password, privacyAccepted: true },
      });
      signIn(data);
      router.replace('/mon-compte');
    } catch (error) {
      const result = toFormErrors(error, API_MESSAGES);
      setErrors(result.fields);
      setFormError(result.form);
      setSubmitCount((count) => count + 1);
      setSubmitting(false);
    }
  };

  const summary = Object.entries(errors).map(([field, message]) => ({ fieldId: FIELD_IDS[field], message }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <ErrorSummary errors={summary} message={formError} submitCount={submitCount} />
      <TextField
        id={FIELD_IDS.email}
        label="Adresse e-mail"
        name="email"
        type="email"
        autoComplete="email"
        value={values.email}
        onChange={update}
        error={errors.email}
        required
      />
      <PasswordField
        id={FIELD_IDS.password}
        label="Mot de passe"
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
        label="Confirmer le mot de passe"
        name="passwordConfirmation"
        autoComplete="new-password"
        value={values.passwordConfirmation}
        onChange={update}
        error={errors.passwordConfirmation}
        required
      />
      <Checkbox
        id={FIELD_IDS.privacyAccepted}
        name="privacyAccepted"
        checked={values.privacyAccepted}
        onChange={update}
        error={errors.privacyAccepted}
        label={
          <>
            J’ai lu la{' '}
            <a href="/confidentialite" target="_blank" rel="noopener">
              politique de confidentialité (nouvel onglet)
            </a>
          </>
        }
      />
      <Button type="submit" fullWidth loading={submitting} loadingLabel="Création du compte…">
        Créer un compte
      </Button>
      <p className={styles.alternative}>
        Déjà un compte ? <Link href="/connexion">Se connecter</Link>
      </p>
    </form>
  );
}
