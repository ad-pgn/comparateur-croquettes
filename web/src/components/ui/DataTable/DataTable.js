import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import Link from 'next/link';
import { useId } from 'react';
import { columnSortState, nextSort } from '@/lib/list-params';
import styles from './DataTable.module.scss';

const SORT_ICONS = { ascending: ArrowUp, descending: ArrowDown, none: ArrowUpDown };

/** What activating a sortable header does, read by screen readers after the column name. */
const SORT_ACTIONS = { ascending: 'trier par ordre décroissant', descending: 'trier par ordre croissant' };

/**
 * @typedef {object} Column
 * @property {string} key
 * @property {string} label Header of the column.
 * @property {(row: any) => import('react').ReactNode} render Content of a cell.
 * @property {string} [sortField] Sort field of the API: the header becomes a sorting link.
 * @property {boolean} [rowHeader] The cell names its row (`<th scope="row">`), e.g. the product name.
 */

/**
 * List table of the back office (component `TableCell`, screen E7): plain rows separated by lines.
 *
 * - The caption names the table for screen readers; it can be visually hidden when the page title already says it.
 * - A sortable header is a link to the list sorted by that column; the current order is given by `aria-sort`
 *   and by an arrow (never by the colour alone).
 * - On a narrow screen, the table scrolls horizontally inside a frame that can be reached and scrolled with the
 *   keyboard.
 * - An empty list shows `emptyMessage` instead of the table.
 *
 * @param {object} props
 * @param {string} props.caption
 * @param {boolean} [props.captionHidden]
 * @param {Column[]} props.columns
 * @param {any[]} props.rows
 * @param {(row: any) => string | number} [props.rowKey] Defaults to `row.id`.
 * @param {string} [props.sort] Current sort of the list, e.g. `-name`.
 * @param {(sort: string) => string} [props.sortHref] Address of the list with another sort (see `listHref`).
 * @param {string} props.emptyMessage e.g. « Aucune marque pour le moment. »
 */
export default function DataTable({
  caption,
  captionHidden = false,
  columns,
  rows,
  rowKey = (row) => row.id,
  sort,
  sortHref,
  emptyMessage,
}) {
  const captionId = useId();

  if (rows.length === 0) {
    return <p className={styles.empty}>{emptyMessage}</p>;
  }

  return (
    // Scrollable region: focusable so that keyboard users can scroll it, and named after the table.
    <div className={styles.frame} role="region" aria-labelledby={captionId} tabIndex={0}>
      <table className={styles.table}>
        <caption id={captionId} className={captionHidden ? 'visually-hidden' : styles.caption}>
          {caption}
        </caption>
        <thead>
          <tr>
            {columns.map((column) => {
              const sortable = Boolean(column.sortField && sortHref && sort);
              const state = sortable ? columnSortState(sort, column.sortField) : undefined;
              const Icon = state ? SORT_ICONS[state] : null;
              return (
                <th key={column.key} scope="col" aria-sort={state}>
                  {sortable ? (
                    <Link href={sortHref(nextSort(sort, column.sortField))} className={styles.sortLink}>
                      {column.label}
                      <span className="visually-hidden">, {SORT_ACTIONS[state] ?? SORT_ACTIONS.descending}</span>
                      <Icon aria-hidden="true" className={styles.sortIcon} />
                    </Link>
                  ) : (
                    column.label
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={rowKey(row)}>
              {columns.map((column) =>
                column.rowHeader ? (
                  <th key={column.key} scope="row">
                    {column.render(row)}
                  </th>
                ) : (
                  <td key={column.key}>{column.render(row)}</td>
                ),
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
