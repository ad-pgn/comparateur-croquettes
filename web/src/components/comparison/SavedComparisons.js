'use client';

import { useEffect, useRef, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import Tag from '@/components/ui/Tag/Tag';
import { apiRequest } from '@/lib/api-client';
import { savedComparisonHref, savedComparisonMeta } from '@/lib/comparison';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import styles from './SavedComparisons.module.scss';

/**
 * « Mes comparaisons » of the member area (E6, US-13): each saved comparison with its date and its products, a
 * product archived since the saving flagged « Produit retiré » (RG-11), « Ouvrir » in the comparator, and
 * « Supprimer » after a confirmation (action that cannot be undone, annotation 3).
 *
 * @param {object} props
 * @param {string} props.sectionClassName
 */
export default function SavedComparisons({ sectionClassName }) {
  const [state, setState] = useState({ status: 'loading', items: [] });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [message, setMessage] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/me/comparisons', { signal: controller.signal })
      .then(({ data }) => setState({ status: 'ready', items: data }))
      .catch((error) => {
        if (error.name !== 'AbortError') {
          setState({ status: 'error', items: [] });
        }
      });
    return () => controller.abort();
  }, []);

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await apiRequest(`/me/comparisons/${toDelete.id}`, { method: 'DELETE' });
      setState((current) => ({ ...current, items: current.items.filter((item) => item.id !== toDelete.id) }));
      setMessage(`Comparaison « ${toDelete.name} » supprimée.`);
      setToDelete(null);
    } catch {
      setDeleteError(GENERIC_ERROR_MESSAGE);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className={sectionClassName} aria-labelledby="mes-comparaisons">
      <h2 id="mes-comparaisons" ref={titleRef} tabIndex={-1} className={styles.title}>
        Mes comparaisons
      </h2>
      <p role="status" className={styles.message}>
        {message}
      </p>
      {state.status === 'error' && <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>}
      {state.status === 'loading' && <p>Chargement de vos comparaisons…</p>}
      {state.status === 'ready' && state.items.length === 0 && (
        <p>Aucune comparaison enregistrée. Enregistrez-en une depuis le comparateur.</p>
      )}
      {state.items.length > 0 && (
        <ul className={styles.list}>
          {state.items.map((comparison) => (
            <li key={comparison.id} className={styles.item}>
              <p className={styles.name}>{comparison.name}</p>
              <p className={styles.meta}>{savedComparisonMeta(comparison)}</p>
              <ul className={styles.products}>
                {comparison.products.map((product) => (
                  <li key={product.id} className={product.withdrawn ? styles.withdrawn : undefined}>
                    {product.brand.name} · {product.name}
                    {product.withdrawn && <Tag>Produit retiré</Tag>}
                  </li>
                ))}
              </ul>
              <div className={styles.actions}>
                <Button href={savedComparisonHref(comparison)} variant="primary">
                  Ouvrir<span className="visually-hidden"> la comparaison {comparison.name}</span>
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setDeleteError(null);
                    setToDelete(comparison);
                  }}
                >
                  Supprimer<span className="visually-hidden"> la comparaison {comparison.name}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={`Supprimer la comparaison « ${toDelete?.name ?? ''} » ?`}
        confirmLabel="Supprimer"
        loading={deleting}
        loadingLabel="Suppression…"
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        // The « Supprimer » button is gone with the comparison: the focus goes to the title of the section.
        fallbackFocusRef={titleRef}
      >
        La comparaison sera définitivement supprimée. Les produits restent consultables sur le site.
      </ConfirmDialog>
    </section>
  );
}
