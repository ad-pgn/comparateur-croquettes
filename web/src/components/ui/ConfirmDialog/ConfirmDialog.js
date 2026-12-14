'use client';

import { useEffect, useId, useRef } from 'react';
import Alert from '../Alert/Alert';
import Button from '../Button/Button';
import styles from './ConfirmDialog.module.scss';

/**
 * Confirmation window before an action that cannot be undone (component `Dialog`), e.g. deleting a brand.
 *
 * Built on the native `<dialog>` element opened with `showModal()`: the rest of the page cannot be reached with the
 * keyboard or a screen reader while it is open. The focus is placed on « Annuler », so that a hasty press on Enter
 * does nothing harmful; the Escape key cancels; when the window closes, the focus goes back to the element that
 * opened it.
 *
 * @param {object} props
 * @param {boolean} props.open
 * @param {string} props.title e.g. « Supprimer la marque Exemple ? »
 * @param {import('react').ReactNode} props.children Consequence of the action.
 * @param {string} props.confirmLabel e.g. « Supprimer »
 * @param {string} [props.cancelLabel]
 * @param {'primary' | 'danger'} [props.variant] `danger` for a destructive action.
 * @param {boolean} [props.loading] The action is in progress: the window cannot be closed.
 * @param {string} [props.loadingLabel] e.g. « Suppression… »
 * @param {string} [props.error] Error returned by the API (e.g. the item is in use), shown in the window.
 * @param {() => void} props.onConfirm
 * @param {() => void} props.onCancel
 * @param {import('react').RefObject<HTMLElement | null>} [props.fallbackFocusRef] Element focused when the window
 *   closes and its opener is gone with the item deleted (e.g. the title of the list).
 */
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Annuler',
  variant = 'danger',
  loading = false,
  loadingLabel,
  error,
  onConfirm,
  onCancel,
  fallbackFocusRef,
}) {
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }
    if (open && !dialog.open) {
      openerRef.current = document.activeElement;
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
      // The opener may be gone with the item deleted: the focus then goes where the page chose.
      if (openerRef.current?.isConnected) {
        openerRef.current.focus?.();
      } else {
        fallbackFocusRef?.current?.focus();
      }
    }
  }, [open, fallbackFocusRef]);

  // Escape: the browser closes the window by itself; it is closed through `onCancel` instead, so that the state of
  // the page stays the reference. Nothing happens while the action is in progress.
  const handleCancel = (event) => {
    event.preventDefault();
    if (!loading) {
      onCancel();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onCancel={handleCancel}
    >
      <h2 id={titleId} className={styles.title}>
        {title}
      </h2>
      <div id={descriptionId} className={styles.description}>
        {children}
      </div>
      {error && <Alert variant="error">{error}</Alert>}
      <div className={styles.actions}>
        {/* Focused when the window opens: in a dialog, `autoFocus` chooses the first focused element. */}
        <Button variant="secondary" onClick={onCancel} disabled={loading} autoFocus>
          {cancelLabel}
        </Button>
        <Button variant={variant} onClick={onConfirm} loading={loading} loadingLabel={loadingLabel}>
          {confirmLabel}
        </Button>
      </div>
    </dialog>
  );
}
