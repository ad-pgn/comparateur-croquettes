'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import dialogStyles from '@/components/ui/ConfirmDialog/ConfirmDialog.module.scss';
import PasswordField from '@/components/ui/PasswordField/PasswordField';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { ACCOUNT_MESSAGES } from '@/lib/validation/account';
import styles from './page.module.scss';

/** French messages of the errors of the API. */
const API_MESSAGES = {
  fields: { currentPassword: ACCOUNT_MESSAGES.currentPassword },
  codes: {
    INVALID_CURRENT_PASSWORD: { field: 'currentPassword', message: ACCOUNT_MESSAGES.invalidCurrentPassword },
  },
};

/**
 * « Supprimer mon compte » and its confirmation window (screen E6b, US-14, RG-17).
 *
 * - Native `<dialog>`: the page behind cannot be reached; the focus goes to the password field when it opens, and
 *   back to « Supprimer mon compte » when it closes; Escape cancels (annotation 2).
 * - « Annuler » is the main button: the action cannot be undone (annotation 3).
 * - The password confirms that the member of the session is the one who asks (a session left open on a shared
 *   computer is not enough).
 *
 * @param {object} props
 * @param {() => void} props.onDeleted Called once the API has deleted the account and closed the sessions.
 */
export default function DeleteAccount({ onDeleted }) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({ fields: {}, form: null });
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  function openDialog() {
    setPassword('');
    setErrors({ fields: {}, form: null });
    setOpen(true);
  }

  function cancel() {
    if (!deleting) {
      setOpen(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (password === '') {
      setErrors({ fields: { currentPassword: ACCOUNT_MESSAGES.currentPassword }, form: null });
      return;
    }
    setDeleting(true);
    try {
      await apiRequest('/me', { method: 'DELETE', body: { currentPassword: password } });
      onDeleted();
    } catch (error) {
      setErrors(toFormErrors(error, API_MESSAGES));
      setPassword('');
      setDeleting(false);
    }
  }

  return (
    <div className={`${styles.section} ${styles.danger}`}>
      <Button ref={openerRef} variant="danger" fullWidth onClick={openDialog} aria-haspopup="dialog">
        Supprimer mon compte
      </Button>

      <dialog
        ref={dialogRef}
        className={dialogStyles.dialog}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onCancel={(event) => {
          event.preventDefault();
          cancel();
        }}
      >
        <form noValidate onSubmit={handleSubmit} className={styles.dialogForm}>
          <h2 id={titleId} className={dialogStyles.title}>
            Supprimer votre compte ?
          </h2>
          <p id={descriptionId}>
            Votre compte, vos favoris et vos comparaisons seront effacés définitivement. Cette action est irréversible.
          </p>
          {errors.form && <Alert variant="error">{errors.form}</Alert>}
          {open && (
            <PasswordField
              label="Mot de passe"
              name="currentPassword"
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              error={errors.fields.currentPassword}
              required
              autoFocus
            />
          )}
          <div className={dialogStyles.actions}>
            <Button onClick={cancel} disabled={deleting}>
              Annuler
            </Button>
            <Button type="submit" variant="danger" loading={deleting} loadingLabel="Suppression…">
              Supprimer définitivement
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
