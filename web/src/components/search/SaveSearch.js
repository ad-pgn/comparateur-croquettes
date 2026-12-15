'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import TextField from '@/components/ui/TextField/TextField';
import dialogStyles from '@/components/ui/ConfirmDialog/ConfirmDialog.module.scss';
import { apiRequest } from '@/lib/api-client';
import { toFormErrors } from '@/lib/form-errors';
import { loginPath } from '@/lib/safe-return-path';
import { SAVED_SEARCH_MAX, SAVED_SEARCH_NAME_MAX, savedSearchNameError } from '@/lib/saved-search';
import { useCurrentPath } from '@/lib/use-current-path';
import styles from './Search.module.scss';

/** French messages of the errors of the API. */
const MESSAGES = {
  fields: { name: 'Indiquez un nom de 100 caractères au plus.' },
  codes: {
    SAVED_SEARCH_LIMIT: {
      message: `Vous avez déjà ${SAVED_SEARCH_MAX} recherches enregistrées : supprimez-en une depuis votre compte, puis réessayez.`,
    },
  },
};

/** Criteria refused by the API: the search shown cannot be saved as it is. */
const CRITERIA_ERROR = 'Cette recherche ne peut pas être enregistrée telle quelle : modifiez-la, puis réessayez.';

/**
 * Saving of the search shown (US-C1), on the results page.
 *
 * - Member: « Enregistrer cette recherche » opens a window asking for a name (native `<dialog>`: the page behind
 *   cannot be reached; Escape cancels; the focus goes back to the button).
 * - Visitor: « Connectez-vous pour enregistrer cette recherche » goes to the login page, which comes back to the same
 *   search: the criteria are in the address.
 * - Administrator: nothing (an administrator account is not a member account).
 *
 * @param {object} props
 * @param {Record<string, string | string[]>} props.criteria Criteria of the search shown (`searchCriteria`).
 */
export default function SaveSearch({ criteria }) {
  const { status, user } = useAuth();
  const currentPath = useCurrentPath();
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const nameRef = useRef(null);
  const titleId = useId();
  const [name, setName] = useState('');
  const [errors, setErrors] = useState({ fields: {}, form: null });
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      openerRef.current?.focus();
    }
  }, [open]);

  if (status === 'loading') {
    return null;
  }
  if (status !== 'authenticated') {
    return (
      <p className={styles.save}>
        <Link href={loginPath(currentPath)}>Connectez-vous pour enregistrer cette recherche</Link>
      </p>
    );
  }
  if (user.role !== 'member') {
    return null;
  }

  function openDialog() {
    setErrors({ fields: {}, form: null });
    setSaved(null);
    setOpen(true);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    const error = savedSearchNameError(name);
    if (error) {
      setErrors({ fields: { name: error }, form: null });
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const { data } = await apiRequest('/me/searches', { method: 'POST', body: { name: name.trim(), criteria } });
      setSaved(data.name);
      setName('');
      setOpen(false);
    } catch (apiError) {
      const formErrors = toFormErrors(apiError, MESSAGES);
      const criteriaRefused = Object.keys(formErrors.fields).some((field) => field.startsWith('criteria'));
      setErrors(criteriaRefused ? { fields: {}, form: CRITERIA_ERROR } : formErrors);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.save}>
      <Button ref={openerRef} variant="secondary" onClick={openDialog} aria-haspopup="dialog">
        Enregistrer cette recherche
      </Button>
      <p role="status" className={styles.saved}>
        {saved && (
          <>
            Recherche « {saved} » enregistrée. <Link href="/mon-compte">Voir mon compte</Link>
          </>
        )}
      </p>

      <dialog
        ref={dialogRef}
        className={dialogStyles.dialog}
        aria-labelledby={titleId}
        onCancel={(event) => {
          event.preventDefault();
          if (!saving) {
            setOpen(false);
          }
        }}
      >
        <form noValidate onSubmit={handleSubmit} className={styles.saveForm}>
          <h2 id={titleId} className={dialogStyles.title}>
            Enregistrer cette recherche
          </h2>
          {errors.form && <Alert variant="error">{errors.form}</Alert>}
          <TextField
            ref={nameRef}
            label="Nom de la recherche"
            help="Par exemple : Adulte sans poulet."
            name="name"
            value={name}
            maxLength={SAVED_SEARCH_NAME_MAX}
            required
            autoComplete="off"
            autoFocus
            error={errors.fields.name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className={dialogStyles.actions}>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={saving}>
              Annuler
            </Button>
            <Button type="submit" loading={saving} loadingLabel="Enregistrement…">
              Enregistrer
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
