'use client';

import { VALUE_BASES } from '@/lib/product-page';
import styles from './ValueBasisToggle.module.scss';

/**
 * « Valeurs brutes / Matière sèche » switch (US-08, E3 annotation 2, E4): two buttons, the active one is given to
 * screen readers by `aria-pressed`.
 *
 * @param {object} props
 * @param {'asFed' | 'dryMatter'} props.value
 * @param {(value: 'asFed' | 'dryMatter') => void} props.onChange
 */
export default function ValueBasisToggle({ value, onChange }) {
  return (
    <div className={styles.toggle} role="group" aria-label="Affichage des valeurs">
      {VALUE_BASES.map((basis) => (
        <button
          key={basis.value}
          type="button"
          className={styles.option}
          aria-pressed={value === basis.value}
          onClick={() => onChange(basis.value)}
        >
          {basis.label}
        </button>
      ))}
    </div>
  );
}
