'use client';

import { useId, useState } from 'react';
import Button from '@/components/ui/Button/Button';
import { FULL_SELECTION_MESSAGE, isSelected, MAX_SELECTION, selectionLabel } from '@/lib/comparison';
import { useComparison } from '@/lib/comparison-store';
import styles from './Comparison.module.scss';

/**
 * « Comparer » button of a result card or of a product page (US-06): adds the product to the selection, or removes
 * it (« Retirer »). With 4 products already selected, the addition is refused with a message under the button
 * (RG-13); the button stays active, so that the message can be reached.
 *
 * Returns the button and its message side by side: the parent places them (the message takes the whole width).
 * The accessible name gives the product: « Comparer Maxi Adult », « Retirer Maxi Adult de la comparaison ».
 *
 * @param {object} props
 * @param {import('@/lib/comparison').SelectedProduct} props.product
 * @param {string} [props.className] Class of the button.
 */
export default function CompareButton({ product, className }) {
  const { selection, add, remove } = useComparison();
  // Text of the status message: read by screen readers after a click, shown only for a refusal.
  const [notice, setNotice] = useState({ text: '', refused: false });
  const messageId = useId();
  const selected = isSelected(selection, product.id);
  // A refusal is outdated once the product is selected, or a place is free again (removed elsewhere).
  const refused = notice.refused && !selected && selection.length >= MAX_SELECTION;

  function handleClick() {
    if (selected) {
      remove(product.id);
      setNotice({ text: `Retiré de la comparaison. ${selectionLabel(selection.length - 1)}.`, refused: false });
    } else if (add(product)) {
      setNotice({ text: `Ajouté à la comparaison. ${selectionLabel(selection.length + 1)}.`, refused: false });
    } else {
      setNotice({ text: FULL_SELECTION_MESSAGE, refused: true });
    }
  }

  return (
    <>
      <Button
        variant={selected ? 'primary' : 'secondary'}
        className={className}
        onClick={handleClick}
        aria-describedby={refused ? messageId : undefined}
      >
        {selected ? 'Retirer' : 'Comparer'}
        <span className="visually-hidden">{selected ? ` ${product.name} de la comparaison` : ` ${product.name}`}</span>
      </Button>
      <p id={messageId} role="status" className={refused ? styles.refused : 'visually-hidden'}>
        {notice.refused && !refused ? '' : notice.text}
      </p>
    </>
  );
}
