'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button/Button';
import Checkbox from '@/components/ui/Checkbox/Checkbox';
import ErrorSummary from '@/components/ui/ErrorSummary/ErrorSummary';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import TextField from '@/components/ui/TextField/TextField';
import { findUnmetPasswordRules } from '@/lib/password-policy';
import styles from './page.module.scss';

/**
 * Demonstration form: checks the fields on submission (nothing is sent) and shows the errors
 * next to the fields and in the summary, without clearing the valid values.
 */
export default function DemoForm() {
  const [values, setValues] = useState({ email: '', password: '', privacy: false });
  const [errors, setErrors] = useState({});
  const [submitCount, setSubmitCount] = useState(0);

  const update = (event) => {
    const { name, type, checked, value } = event.target;
    setValues((current) => ({ ...current, [name]: type === 'checkbox' ? checked : value }));
  };

  const submit = (event) => {
    event.preventDefault();
    const next = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
      next.email = 'Saisissez une adresse e-mail valide, par exemple nom@exemple.fr.';
    }
    if (findUnmetPasswordRules(values.password).length > 0) {
      next.password = 'Le mot de passe ne respecte pas les règles indiquées.';
    }
    if (!values.privacy) {
      next.privacy = 'Vous devez avoir pris connaissance de la politique de confidentialité.';
    }
    setErrors(next);
    setSubmitCount((count) => count + 1);
  };

  const summary = [
    ['email', 'demo-email'],
    ['password', 'demo-password'],
    ['privacy', 'demo-privacy'],
  ]
    .filter(([name]) => errors[name])
    .map(([name, fieldId]) => ({ fieldId, message: errors[name] }));

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <ErrorSummary errors={summary} submitCount={submitCount} />
      <p>Tous les champs sont obligatoires.</p>
      <TextField
        id="demo-email"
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
        id="demo-password"
        label="Mot de passe"
        name="password"
        autoComplete="new-password"
        value={values.password}
        onChange={update}
        error={errors.password}
        showRules
        required
      />
      <Checkbox
        id="demo-privacy"
        name="privacy"
        checked={values.privacy}
        onChange={update}
        error={errors.privacy}
        label={
          <>
            J’ai pris connaissance de la <a href="/confidentialite">politique de confidentialité</a>.
          </>
        }
      />
      <Button type="submit">Vérifier le formulaire</Button>
      {submitCount > 0 && summary.length === 0 && <p role="status">Formulaire valide (rien n’est envoyé).</p>}
    </form>
  );
}
