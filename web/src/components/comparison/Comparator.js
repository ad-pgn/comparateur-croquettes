'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import { compareHref, MAX_SELECTION, MIN_COMPARISON, selectionOf } from '@/lib/comparison';
import { comparisonTitle, unavailableMessage } from '@/lib/comparison-table';
import { replaceSelection, useComparison } from '@/lib/comparison-store';
import ComparisonTable from './ComparisonTable';
import SaveComparison from './SaveComparison';
import SelectionList from './SelectionList';
import styles from './Comparison.module.scss';

/**
 * Comparator (screen E4, US-07). The products compared are those of the address (`/comparer?produits=12,15`), read
 * by the server: the comparison can be shared with a link.
 *
 * - The products of the address become the selection kept by the browser (shared link, product no longer
 *   available), so that the header and the buttons « Comparer » agree with the table.
 * - With fewer than 2 products in the address, the comparator opens the selection kept by the browser.
 * - With fewer than 2 products, the list of the selection invites to add some (E4, annotation 10).
 * - A member can save the comparison under a name (US-12); a visitor is invited to log in.
 *
 * @param {object} props
 * @param {{ products: object[], constituents: object[], unavailableIds: number[] } | null} props.comparison Read
 *   by the server when the address gives 2 to 4 products.
 * @param {boolean} [props.failed] The API could not be reached.
 */
export default function Comparator({ comparison, failed = false }) {
  const router = useRouter();
  const { selection, remove } = useComparison();
  const titleRef = useRef(null);
  const products = comparison?.products ?? [];

  // The address decides what is compared: the selection follows it.
  useEffect(() => {
    if (comparison) {
      replaceSelection(selectionOf(comparison.products));
    }
  }, [comparison]);

  // Fewer than 2 products in the address: open the selection kept by the browser, if it can be compared.
  useEffect(() => {
    if (!comparison && !failed && selection.length >= MIN_COMPARISON) {
      router.replace(compareHref(selection));
    }
  }, [comparison, failed, selection, router]);

  function handleRemove(id) {
    router.replace(compareHref(remove(id)), { scroll: false });
    // The button disappears with its column: the focus goes back to the title of the page.
    titleRef.current?.focus();
  }

  const compared = products.length >= MIN_COMPARISON;
  return (
    <>
      <h1 ref={titleRef} tabIndex={-1} className={styles.title}>
        {compared ? comparisonTitle(products.length) : 'Comparer des croquettes'}
      </h1>

      {failed && (
        <Alert variant="error">La comparaison ne peut pas être affichée pour le moment. Réessayez plus tard.</Alert>
      )}
      {comparison?.unavailableIds.length > 0 && (
        <Alert variant="warning">{unavailableMessage(comparison.unavailableIds.length)}</Alert>
      )}

      {compared ? (
        <>
          <SaveComparison productIds={products.map((product) => product.id)} />
          <ComparisonTable comparison={comparison} onRemove={handleRemove} />
          {products.length < MAX_SELECTION && (
            <p className={styles.noPrint}>
              <Button variant="secondary" href="/croquettes">
                Ajouter un produit
              </Button>
            </p>
          )}
        </>
      ) : (
        !failed && <SelectionList />
      )}
    </>
  );
}
