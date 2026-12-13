'use client';

import { useState } from 'react';
import { constituentRows, dryMatterNote } from '@/lib/product-page';
import styles from './ProductSheet.module.scss';
import ValueBasisToggle from './ValueBasisToggle';

/**
 * Analytical constituents of the product page (E3): values as on the label, or on dry matter (US-08, RG-07). The
 * values on dry matter are calculated by the API; without declared moisture, « Non calculable » (annotation 3).
 * Rendered on the server with the values as fed: the page reads well without JavaScript.
 *
 * @param {object} props
 * @param {object[]} props.constituents Constituents of the product read from the API.
 */
export default function ConstituentsSection({ constituents }) {
  const [basis, setBasis] = useState('asFed');
  const dryMatter = basis === 'dryMatter';

  return (
    <section className={styles.section} aria-labelledby="section-constituants">
      <h2 id="section-constituants">Constituants analytiques</h2>
      <ValueBasisToggle value={basis} onChange={setBasis} />
      <table className={`${styles.table} ${styles.constituents}`}>
        <caption className="visually-hidden">
          {dryMatter
            ? 'Constituants analytiques, valeurs sur matière sèche'
            : 'Constituants analytiques déclarés sur l’étiquette'}
        </caption>
        <thead>
          <tr>
            <th scope="col">Constituant</th>
            <th scope="col">{dryMatter ? 'Sur matière sèche' : 'Valeur'}</th>
          </tr>
        </thead>
        <tbody>
          {constituentRows(constituents, basis).map((row) => (
            <tr key={row.code}>
              <th scope="row">{row.name}</th>
              <td className={row.declared ? undefined : styles.muted}>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {dryMatter && <p className={styles.note}>{dryMatterNote(constituents)}</p>}
    </section>
  );
}
