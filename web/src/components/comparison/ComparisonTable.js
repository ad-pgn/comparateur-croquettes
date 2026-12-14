'use client';

import { TriangleAlert } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import ValueBasisToggle from '@/components/product/ValueBasisToggle';
import Button from '@/components/ui/Button/Button';
import { basisLabel, printedLine, todayInFrance, VETERINARY_NOTICE } from '@/lib/comparison-export';
import { comparisonGroups, MARK_LABELS } from '@/lib/comparison-table';
import { useCurrentPath } from '@/lib/use-current-path';
import { useInBrowser } from '@/lib/use-in-browser';
import ComparisonExport from './ComparisonExport';
import styles from './Comparison.module.scss';

const MARKS = { highest: '▲', lowest: '▼' };

/** Content of a cell: the value, its mark (▲ ▼, in bold, without colour: RG-12), and a second line. */
function Value({ cell }) {
  return (
    <>
      <span className={cell.mark ? styles.marked : undefined}>
        {cell.text}
        {cell.mark && (
          <>
            <span aria-hidden="true"> {MARKS[cell.mark]}</span>
            <span className="visually-hidden"> ({MARK_LABELS[cell.mark]})</span>
          </>
        )}
      </span>
      {cell.detail && <span className={styles.detail}>{cell.detail}</span>}
      {cell.outdated && (
        <span className={styles.outdated}>
          <TriangleAlert aria-hidden="true" className={styles.icon} />À actualiser
        </span>
      )}
    </>
  );
}

/**
 * Comparison table (screen E4, US-07): a real HTML table, one column per product and one row per criterion, with
 * row and column headers (annotation 3).
 *
 * - Narrow screen: the column of the criteria stays in place, the products scroll horizontally; the frame can be
 *   reached and scrolled with the keyboard (annotations 1 and 3).
 * - Wide screen: the row of the product names stays at the top of the screen while scrolling (annotation 2).
 * - Each « Retirer » button has a full name: « Retirer Maxi Adult de la comparaison » (annotation 4).
 * - « Valeurs brutes / Matière sèche » switches the constituents (US-08); the marks follow the values shown.
 * - Export (US-C4): the file and the printed version repeat the values shown.
 *
 * @param {object} props
 * @param {{ products: object[], constituents: object[] }} props.comparison
 * @param {(id: number) => void} props.onRemove
 */
export default function ComparisonTable({ comparison, onRemove }) {
  const { products } = comparison;
  const captionId = useId();
  const [basis, setBasis] = useState('asFed');
  const groups = comparisonGroups(comparison, basis);
  const inBrowser = useInBrowser();
  const currentPath = useCurrentPath();

  return (
    <div className={styles.comparison}>
      {/* Printed version only (US-C4): where and when the comparison comes from. */}
      {inBrowser && (
        <p className={styles.printOnly}>{printedLine(todayInFrance(), `${window.location.origin}${currentPath}`)}</p>
      )}
      <p className={styles.printOnly}>Valeurs : {basisLabel(basis)}</p>
      <p className={styles.scrollHint}>Faites défiler le tableau horizontalement pour voir tous les produits.</p>
      <div className={styles.help}>
        <ValueBasisToggle value={basis} onChange={setBasis} />
        <p className={styles.legend}>
          <span aria-hidden="true">▲</span> valeur la plus haute · <span aria-hidden="true">▼</span> valeur la plus
          basse, sans jugement de valeur
        </p>
      </div>

      <div className={styles.frame} role="region" aria-labelledby={captionId} tabIndex={0}>
        <table className={styles.table}>
          <caption id={captionId} className="visually-hidden">
            Comparaison de {products.length} produits, critère par critère,{' '}
            {basis === 'dryMatter' ? 'constituants sur matière sèche' : 'valeurs brutes'}
          </caption>
          <thead>
            <tr>
              <th scope="col" className={styles.corner}>
                Critères
              </th>
              {products.map((product) => (
                <th key={product.id} scope="col" className={styles.product}>
                  <Link href={`/croquettes/${product.slug}`} className={styles.productName}>
                    {product.name}
                  </Link>
                  <span className={styles.detail}>
                    {product.brand.name} · {product.productLine.name}
                  </span>
                  <Button variant="secondary" className={styles.remove} onClick={() => onRemove(product.id)}>
                    Retirer<span className="visually-hidden"> {product.name} de la comparaison</span>
                  </Button>
                </th>
              ))}
            </tr>
          </thead>
          {groups.map((group) => (
            <tbody key={group.key}>
              <tr className={styles.group}>
                <th scope="rowgroup" colSpan={products.length + 1}>
                  <span>{group.label}</span>
                </th>
              </tr>
              {group.rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.label}</th>
                  {row.cells.map((cell, index) => (
                    <td key={products[index].id} className={cell.muted ? styles.none : undefined}>
                      <Value cell={cell} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
      {basis === 'dryMatter' && (
        <p className={styles.detail}>
          Valeur sur matière sèche = valeur brute × 100 ÷ (100 − humidité). L’humidité reste la valeur brute : elle sert
          au calcul. « Non calculable » : humidité non déclarée sur l’étiquette.
        </p>
      )}
      <p className={styles.printOnly}>{VETERINARY_NOTICE}</p>
      <ComparisonExport comparison={comparison} basis={basis} />
    </div>
  );
}
