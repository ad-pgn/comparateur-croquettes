'use client';

import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import Button from '@/components/ui/Button/Button';
import { apiRequest } from '@/lib/api-client';
import { activeFilterCount, emptyFilters } from '@/lib/filters';
import { apiQueryOf, resultsLabel, searchHref } from '@/lib/search';
import FilterPanel from './FilterPanel';
import styles from './Filters.module.scss';

/** Wait after a change before counting the results: a few quick clicks make one request. */
const COUNT_DELAY_MS = 300;

/**
 * Filters of the mobile screen (E2b): the « Filtres (n) » button opens a panel over the page (native `<dialog>`,
 * opened with `showModal()`: the page behind cannot be reached). The choices are only applied with « Afficher n
 * résultats », whose number is updated at each change (annotation 5). The cross and the Escape key close the panel
 * without applying; the focus goes back to « Filtres (n) » (annotation 4).
 *
 * @param {object} props
 * @param {{ q: string, tri: string, filters: object }} props.current State of the page.
 * @param {Record<string, object[]>} props.options Choices of the filters.
 * @param {number} props.totalItems Number of results of the page.
 */
export default function MobileFilters({ current, options, totalItems }) {
  const router = useRouter();
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(current.filters);
  const [panelKey, setPanelKey] = useState(0);
  const [count, setCount] = useState(totalItems);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Number of results of the choices not applied yet.
  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      const query = new URLSearchParams(apiQueryOf({ q: current.q, filters: draft, pageSize: 1 }));
      apiRequest(`/products?${query}`, { signal: controller.signal })
        .then(({ meta }) => setCount(meta.totalItems))
        .catch((error) => {
          if (error.name !== 'AbortError') {
            setCount(null);
          }
        });
    }, COUNT_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, draft, current.q]);

  const openPanel = () => {
    setDraft(current.filters);
    setPanelKey((key) => key + 1);
    setCount(totalItems);
    setOpen(true);
  };

  const closePanel = () => {
    setOpen(false);
    openerRef.current?.focus();
  };

  const showResults = (event) => {
    event.preventDefault();
    setOpen(false);
    router.push(searchHref(current, { filters: draft }));
  };

  const clearAll = () => {
    setDraft(emptyFilters());
    // The number fields keep their own texts: a new panel starts from the empty filters.
    setPanelKey((key) => key + 1);
  };

  const active = activeFilterCount(current.filters);

  return (
    <div className={styles.mobile}>
      <Button ref={openerRef} variant="secondary" onClick={openPanel} aria-haspopup="dialog">
        Filtres{active > 0 ? ` (${active})` : ''}
      </Button>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        aria-labelledby="mobile-filters-title"
        onCancel={(event) => {
          event.preventDefault();
          closePanel();
        }}
      >
        <form className={styles.dialogForm} onSubmit={showResults}>
          <div className={styles.dialogHeader}>
            <h2 id="mobile-filters-title" className={styles.title}>
              Filtres
            </h2>
            <button type="button" className={styles.close} onClick={closePanel} aria-label="Fermer les filtres">
              <X aria-hidden="true" />
            </button>
          </div>
          <div className={styles.dialogBody}>
            {open && (
              <FilterPanel
                key={panelKey}
                idPrefix="filtres-mobile"
                filters={draft}
                options={options}
                onChange={setDraft}
              />
            )}
          </div>
          <div className={styles.dialogFooter}>
            <p role="status" className="visually-hidden">
              {count === null ? '' : resultsLabel(count)}
            </p>
            <Button type="button" variant="secondary" onClick={clearAll}>
              Tout effacer
            </Button>
            <Button type="submit">
              {count === null ? 'Afficher les résultats' : `Afficher ${resultsLabel(count).toLowerCase()}`}
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
