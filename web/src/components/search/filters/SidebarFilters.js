'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { RESULTS_PATH, searchHref } from '@/lib/search';
import FilterPanel from './FilterPanel';
import styles from './Filters.module.scss';

/**
 * Filters of the desktop screen (E2): a column beside the results. Each filter applies as soon as it is checked,
 * without any button (annotation 11); a range or a price applies when its field is left. Without JavaScript, the
 * column is a `GET` form with a button.
 *
 * @param {object} props
 * @param {{ q: string, tri: string, filters: object }} props.current State of the page.
 * @param {Record<string, object[]>} props.options Choices of the filters.
 */
export default function SidebarFilters({ current, options }) {
  const router = useRouter();
  // Shown at once while the new results load; the page gives a new key to this component once they are there.
  const [filters, setFilters] = useState(current.filters);
  const currentHref = searchHref(current, {});

  const apply = (next) => {
    setFilters(next);
    const href = searchHref(current, { filters: next });
    if (href !== currentHref) {
      router.push(href, { scroll: false });
    }
  };

  return (
    <form method="get" action={RESULTS_PATH} className={styles.sidebar} aria-labelledby="filters-title">
      <h2 id="filters-title" className={styles.title}>
        Filtres
      </h2>
      {current.q && <input type="hidden" name="q" value={current.q} />}
      {current.tri !== 'nom' && <input type="hidden" name="tri" value={current.tri} />}
      <FilterPanel idPrefix="filtres" filters={filters} options={options} onChange={apply} />
      <noscript>
        <button type="submit" className={styles.noscriptSubmit}>
          Appliquer les filtres
        </button>
      </noscript>
    </form>
  );
}
