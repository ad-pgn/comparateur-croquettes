import { X } from 'lucide-react';
import Link from 'next/link';
import { activeFilterTags, emptyFilters } from '@/lib/filters';
import { searchHref } from '@/lib/search';
import styles from './Filters.module.scss';

/**
 * Active filters (E2): one tag per choice, removed by its cross (annotation 3: « Retirer le filtre Adulte »), and
 * « Tout effacer ». Links: they work without JavaScript, and the address stays the state of the page.
 *
 * @param {object} props
 * @param {{ q: string, tri: string, filters: object }} props.current State of the page.
 * @param {Record<string, object[]>} props.options Choices of the filters.
 */
export default function ActiveFilters({ current, options }) {
  const tags = activeFilterTags(current.filters, options);
  if (tags.length === 0) {
    return null;
  }
  return (
    <div className={styles.active}>
      <ul className={styles.activeList} aria-label="Filtres actifs">
        {tags.map((tag) => (
          <li key={tag.key}>
            <Link
              href={searchHref(current, { filters: tag.filters })}
              className={styles.activeTag}
              aria-label={`Retirer le filtre ${tag.label}`}
              scroll={false}
            >
              {tag.label}
              <X aria-hidden="true" className={styles.activeIcon} />
            </Link>
          </li>
        ))}
      </ul>
      <Link href={searchHref(current, { filters: emptyFilters() })} scroll={false}>
        Tout effacer
      </Link>
    </div>
  );
}
