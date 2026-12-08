'use client';

import { useState } from 'react';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import Select from '@/components/ui/Select/Select';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import TextArea from '@/components/ui/TextArea/TextArea';
import styles from './page.module.scss';

const BRAND_OPTIONS = [
  { value: '1', label: 'Marque A' },
  { value: '2', label: 'Marque B' },
  { value: '3', label: 'Marque C' },
];

/**
 * Demonstration of the interactive back-office components: drop-down list, multi-line field, confirmation window
 * and success message. Nothing is sent: the deletion is simulated, the second time with the error of an item in use.
 */
export default function BackOfficeDemo() {
  const [brand, setBrand] = useState('');
  const [composition, setComposition] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [attempts, setAttempts] = useState(0);

  const openDialog = () => {
    setError('');
    setMessage('');
    setDialogOpen(true);
  };

  const confirmDeletion = () => {
    setDeleting(true);
    // Simulated request: the first deletion succeeds, the next ones are refused like a brand used by products.
    setTimeout(() => {
      setDeleting(false);
      if (attempts === 0) {
        setDialogOpen(false);
        setMessage('Marque exemple supprimée.');
      } else {
        setError('Cette marque est utilisée par 3 produits : elle ne peut pas être supprimée.');
      }
      setAttempts((count) => count + 1);
    }, 600);
  };

  return (
    <div className={styles.form}>
      <Select
        label="Marque"
        name="brand"
        placeholder="Choisir une marque"
        options={BRAND_OPTIONS}
        value={brand}
        onChange={(event) => setBrand(event.target.value)}
        help="Les gammes proposées dépendent de la marque choisie."
      />
      <Select
        label="Gamme"
        name="productLine"
        placeholder="Choisir une gamme"
        options={[]}
        defaultValue=""
        error="Choisissez la gamme du produit."
      />
      <TextArea
        label="Composition"
        name="composition"
        value={composition}
        onChange={(event) => setComposition(event.target.value)}
        help="Ingrédients dans l’ordre de l’étiquette, séparés par des virgules."
      />

      <StatusMessage>{message}</StatusMessage>
      <div className={styles.row}>
        <Button variant="danger" onClick={openDialog}>
          Supprimer la marque exemple
        </Button>
      </div>
      <ConfirmDialog
        open={dialogOpen}
        title="Supprimer la marque exemple ?"
        confirmLabel="Supprimer"
        loading={deleting}
        loadingLabel="Suppression…"
        error={error}
        onConfirm={confirmDeletion}
        onCancel={() => setDialogOpen(false)}
      >
        <p>La marque et ses gammes seront supprimées définitivement.</p>
      </ConfirmDialog>
    </div>
  );
}
