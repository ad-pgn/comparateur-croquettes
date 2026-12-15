'use client';

import { useEffect, useRef, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import ConfirmDialog from '@/components/ui/ConfirmDialog/ConfirmDialog';
import { apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import { savedSearchHref, savedSearchMeta, savedSearchSummary } from '@/lib/saved-search';
import styles from './SavedSearches.module.scss';

/**
 * « Mes recherches » of the member area (E6, US-C1): each saved search with its date and a summary of its criteria,
 * « Relancer » on the results page (the products of the day), and « Supprimer » after a confirmation, in the same
 * window as for a comparison (annotation 3).
 *
 * @param {object} props
 * @param {string} props.sectionClassName
 */
export default function SavedSearches({ sectionClassName }) {
  const [state, setState] = useState({ status: 'loading', items: [] });
  const [toDelete, setToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [message, setMessage] = useState('');
  const titleRef = useRef(null);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/me/searches', { signal: controller.signal })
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
      await apiRequest(`/me/searches/${toDelete.id}`, { method: 'DELETE' });
      setState((current) => ({ ...current, items: current.items.filter((item) => item.id !== toDelete.id) }));
      setMessage(`Recherche « ${toDelete.name} » supprimée.`);
      setToDelete(null);
    } catch {
      setDeleteError(GENERIC_ERROR_MESSAGE);
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section className={sectionClassName} aria-labelledby="mes-recherches">
      <h2 id="mes-recherches" ref={titleRef} tabIndex={-1} className={styles.title}>
        Mes recherches
      </h2>
      <p role="status">{message}</p>
      {state.status === 'error' && <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>}
      {state.status === 'loading' && <p>Chargement de vos recherches…</p>}
      {state.status === 'ready' && state.items.length === 0 && (
        <p>Aucune recherche enregistrée. Enregistrez-en une depuis la page des résultats.</p>
      )}
      {state.items.length > 0 && (
        <ul className={styles.list}>
          {state.items.map((search) => (
            <li key={search.id} className={styles.item}>
              <p className={styles.name}>{search.name}</p>
              <p className={styles.meta}>{savedSearchMeta(search)}</p>
              <p className={styles.summary}>{savedSearchSummary(search.criteria)}</p>
              <div className={styles.actions}>
                <Button href={savedSearchHref(search.criteria)} variant="primary">
                  Relancer<span className="visually-hidden"> la recherche {search.name}</span>
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setDeleteError(null);
                    setToDelete(search);
                  }}
                >
                  Supprimer<span className="visually-hidden"> la recherche {search.name}</span>
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={toDelete !== null}
        title={`Supprimer la recherche « ${toDelete?.name ?? ''} » ?`}
        confirmLabel="Supprimer"
        loading={deleting}
        loadingLabel="Suppression…"
        error={deleteError}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(null)}
        // The « Supprimer » button is gone with the search: the focus goes to the title of the section.
        fallbackFocusRef={titleRef}
      >
        La recherche sera définitivement supprimée. Les produits restent consultables sur le site.
      </ConfirmDialog>
    </section>
  );
}
