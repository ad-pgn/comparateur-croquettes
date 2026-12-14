'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import TextField from '@/components/ui/TextField/TextField';
import dialogStyles from '@/components/ui/ConfirmDialog/ConfirmDialog.module.scss';
import { apiRequest } from '@/lib/api-client';
import { COMPARISON_NAME_MAX, comparisonNameError } from '@/lib/comparison';
import { toFormErrors } from '@/lib/form-errors';
import { loginPath } from '@/lib/safe-return-path';
import { useCurrentPath } from '@/lib/use-current-path';
import styles from './Comparison.module.scss';

/** French messages of the errors of the API. */
const MESSAGES = {
  fields: {
    name: 'Indiquez un nom de 100 caractères au plus.',
    productIds: 'Un produit de la comparaison n’est plus disponible : retirez-le, puis réessayez.',
  },
};

/**
 * Saving of a comparison (US-12, E4 annotations 8 and 9).
 *
 * - Member: « Enregistrer la comparaison » opens a window asking for a name (native `<dialog>`: the page behind
 *   cannot be reached; Escape cancels; the focus goes back to the button).
 * - Visitor: « Connectez-vous pour enregistrer cette comparaison » goes to the login page, which comes back here;
 *   the products are kept in the address and in the browser (RG-13: only a member can save).
 * - Administrator: nothing (an administrator account is not a member account).
 *
 * @param {object} props
 * @param {number[]} props.productIds Products of the comparison, in their order.
 */
export default function SaveComparison({ productIds }) {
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
        <Link href={loginPath(currentPath)}>Connectez-vous pour enregistrer cette comparaison</Link>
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
    const error = comparisonNameError(name);
    if (error) {
      setErrors({ fields: { name: error }, form: null });
      nameRef.current?.focus();
      return;
    }
    setSaving(true);
    try {
      const { data } = await apiRequest('/me/comparisons', {
        method: 'POST',
        body: { name: name.trim(), productIds },
      });
      setSaved(data.name);
      setName('');
      setOpen(false);
    } catch (apiError) {
      setErrors(toFormErrors(apiError, MESSAGES));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.save}>
      <Button ref={openerRef} variant="secondary" onClick={openDialog} aria-haspopup="dialog">
        Enregistrer la comparaison
      </Button>
      <p role="status" className={styles.saved}>
        {saved && (
          <>
            Comparaison « {saved} » enregistrée. <Link href="/mon-compte">Voir mon compte</Link>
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
            Enregistrer la comparaison
          </h2>
          {errors.form && <Alert variant="error">{errors.form}</Alert>}
          {errors.fields.productIds && <Alert variant="error">{errors.fields.productIds}</Alert>}
          <TextField
            ref={nameRef}
            label="Nom de la comparaison"
            help="Par exemple : Pour Filou, adulte stérilisé."
            name="name"
            value={name}
            maxLength={COMPARISON_NAME_MAX}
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
