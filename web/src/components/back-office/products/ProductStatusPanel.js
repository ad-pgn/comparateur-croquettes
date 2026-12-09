'use client';

import { useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import Tag from '@/components/ui/Tag/Tag';
import { publicationGapLabel, statusActions, statusLabel } from '@/lib/products';
import styles from './Products.module.scss';

/**
 * Status of a product and its changes (US-21, E8): publish, unpublish, archive, put back as a draft, delete.
 *
 * - « Publier » is only offered when the conditions of RG-10 are met; otherwise the missing conditions are listed
 *   (annotations 1 and 2 of E8).
 * - A status applies to the saved product: with unsaved changes, the administrator is asked to save first.
 *
 * @param {object} props
 * @param {object} props.product Saved product, with `status` and `publication`.
 * @param {object} props.options Choices of the form (names of the constituents).
 * @param {boolean} props.dirty The form has unsaved changes.
 * @param {string | null} props.busyStatus Status being applied.
 * @param {(action: { status: string, done: string }) => void} props.onChangeStatus
 * @param {{ open: boolean, pending: boolean, error: string }} props.deletion
 * @param {() => void} props.onAskDeletion
 * @param {() => void} props.onConfirmDeletion
 * @param {() => void} props.onCancelDeletion
 */
export default function ProductStatusPanel({
  product,
  options,
  dirty,
  busyStatus,
  onChangeStatus,
  deletion,
  onAskDeletion,
  onConfirmDeletion,
  onCancelDeletion,
}) {
  const [saveFirst, setSaveFirst] = useState(false);
  const { ready, missing } = product.publication;
  const actions = statusActions(product.status, ready);

  const run = (action) => {
    setSaveFirst(dirty);
    if (!dirty) {
      onChangeStatus(action);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="section-statut">
      <h2 id="section-statut">Statut et publication</h2>
      <p>
        Statut actuel : <Tag>{statusLabel(product.status)}</Tag>
      </p>

      {!ready && product.status !== 'published' && (
        <div className={styles.gaps}>
          <Alert variant="warning">Conditions de publication manquantes (RG-10) :</Alert>
          <ul>
            {missing.map((gap) => (
              <li key={gap.field}>{publicationGapLabel(gap, options)}</li>
            ))}
          </ul>
        </div>
      )}

      {saveFirst && (
        <Alert variant="warning">
          Enregistrez d’abord vos modifications : le statut s’applique au produit enregistré.
        </Alert>
      )}

      <div className={styles.headerActions}>
        {actions.map((action) => (
          <Button
            key={action.status}
            variant={action.status === 'published' ? 'primary' : 'secondary'}
            loading={busyStatus === action.status}
            loadingLabel="Modification…"
            disabled={busyStatus !== null && busyStatus !== action.status}
            onClick={() => run(action)}
          >
            {action.label}
          </Button>
        ))}
        {product.status !== 'published' && (
          <Button variant="danger" onClick={onAskDeletion}>
            Supprimer le produit
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={deletion.open}
        title={`Supprimer « ${product.name} » ?`}
        confirmLabel="Supprimer"
        loading={deletion.pending}
        loadingLabel="Suppression…"
        error={deletion.error}
        onConfirm={onConfirmDeletion}
        onCancel={onCancelDeletion}
      >
        <p>Le produit, ses formats, ses relevés de prix et ses sources seront supprimés définitivement.</p>
        <p>Un produit gardé par des membres (favoris, comparaisons) ne peut pas être supprimé : archivez-le.</p>
      </ConfirmDialog>
    </section>
  );
}
