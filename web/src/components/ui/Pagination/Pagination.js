import Link from 'next/link';
import { paginationItems } from '@/lib/list-params';
import styles from './Pagination.module.scss';

/**
 * Pagination of a list (component `Pagination`, screen E7). Each page is a link, so that the address can be shared;
 * the current page is announced (`aria-current="page"`). Nothing is shown when the list fits on one page.
 *
 * @param {object} props
 * @param {number} props.page Current page, from 1.
 * @param {number} props.totalPages
 * @param {(page: number) => string} props.hrefFor Address of a page (see `listHref`).
 * @param {string} [props.label] Name of the navigation, when a page has several lists.
 */
export default function Pagination({ page, totalPages, hrefFor, label = 'Pagination' }) {
  if (totalPages <= 1) {
    return null;
  }

  const previous = page > 1 ? page - 1 : null;
  const next = page < totalPages ? page + 1 : null;

  return (
    <nav aria-label={label} className={styles.pagination}>
      <ul className={styles.list}>
        <li>
          {previous ? (
            <Link href={hrefFor(previous)} className={styles.step}>
              Précédent
            </Link>
          ) : (
            // Not a link on the first page: nothing to activate, but the place stays the same.
            <span className={`${styles.step} ${styles.disabled}`} aria-disabled="true">
              Précédent
            </span>
          )}
        </li>
        {paginationItems(page, totalPages).map((number, index) =>
          number === null ? (
            <li key={`gap-${index}`} className={styles.gap} aria-hidden="true">
              …
            </li>
          ) : (
            <li key={number}>
              <Link
                href={hrefFor(number)}
                className={styles.number}
                aria-current={number === page ? 'page' : undefined}
                aria-label={`Page ${number}`}
              >
                {number}
              </Link>
            </li>
          ),
        )}
        <li>
          {next ? (
            <Link href={hrefFor(next)} className={styles.step}>
              Suivant
            </Link>
          ) : (
            <span className={`${styles.step} ${styles.disabled}`} aria-disabled="true">
              Suivant
            </span>
          )}
        </li>
      </ul>
    </nav>
  );
}
