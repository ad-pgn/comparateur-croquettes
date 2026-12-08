import Link from 'next/link';
import { REFERENCES } from '@/lib/references';
import styles from '../lists/Lists.module.scss';

/**
 * Navigation between the six reference lists. The current list is announced (`aria-current="page"`).
 *
 * @param {object} props
 * @param {string} props.current Slug of the current list.
 */
export default function ReferenceNav({ current }) {
  return (
    <nav aria-label="Référentiels" className={styles.nav}>
      <ul className={styles.navList}>
        {REFERENCES.map((reference) => (
          <li key={reference.slug}>
            <Link
              href={`/back-office/referentiels/${reference.slug}`}
              className={styles.navLink}
              aria-current={reference.slug === current ? 'page' : undefined}
            >
              {reference.title}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
