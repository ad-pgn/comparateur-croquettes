'use client';

import Link from 'next/link';
import { useRef, useSyncExternalStore } from 'react';
import Button from '@/components/ui/Button/Button';
import { MAX_SELECTION, MIN_COMPARISON, selectionLabel } from '@/lib/comparison';
import { useComparison } from '@/lib/comparison-store';
import styles from './Comparison.module.scss';

/** True once the page runs in the browser: the selection is only known there. */
const noSubscription = () => () => {};
const useInBrowser = () =>
  useSyncExternalStore(
    noSubscription,
    () => true,
    () => false,
  );

/**
 * Products selected for the comparison, on the comparator page (US-06): each one can be removed; with fewer than
 * 2 products, an invitation to add some (E4, annotation 10). « Ajouter un produit » only with fewer than 4
 * (annotation 11).
 */
export default function SelectionList() {
  const { selection, remove } = useComparison();
  const inBrowser = useInBrowser();
  const headingRef = useRef(null);

  // The stored selection is unknown before the page runs in the browser: nothing to show yet (no wrong message).
  if (!inBrowser) {
    return null;
  }

  function handleRemove(id) {
    remove(id);
    // The button disappears with the product: the focus goes back to the title of the list.
    headingRef.current?.focus();
  }

  return (
    <section className={styles.selection} aria-labelledby="selection-title">
      <h2 id="selection-title" ref={headingRef} tabIndex={-1} className={styles.selectionTitle}>
        {selection.length === 0 ? 'Aucun produit sélectionné' : selectionLabel(selection.length)}
      </h2>

      {selection.length < MIN_COMPARISON && (
        <div className={styles.invitation}>
          <p>Ajoutez au moins deux produits pour les comparer.</p>
          <p className={styles.muted}>
            Utilisez le bouton « Comparer » d’un résultat de recherche ou d’une fiche produit, jusqu’à {MAX_SELECTION}{' '}
            produits.
          </p>
        </div>
      )}

      {selection.length > 0 && (
        <ul className={styles.selectedList}>
          {selection.map((product) => (
            <li key={product.id} className={styles.selected}>
              <div>
                <Link href={`/croquettes/${product.slug}`} className={styles.selectedName}>
                  {product.name}
                </Link>
                <p className={styles.muted}>{product.brand}</p>
              </div>
              <Button variant="secondary" onClick={() => handleRemove(product.id)}>
                Retirer<span className="visually-hidden"> {product.name} de la comparaison</span>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {selection.length < MAX_SELECTION && (
        <p>
          <Button variant={selection.length < MIN_COMPARISON ? 'primary' : 'secondary'} href="/croquettes">
            {selection.length === 0 ? 'Parcourir les croquettes' : 'Ajouter un produit'}
          </Button>
        </p>
      )}
    </section>
  );
}
