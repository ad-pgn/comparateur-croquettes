import { CircleUserRound } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import CompareLink from '@/components/comparison/CompareLink';
import Brand from '../Brand/Brand';
import Container from '../Container/Container';
import AccountLink from './AccountLink';
import CatalogueLink from './CatalogueLink';
import styles from './Header.module.scss';

/**
 * Header shared by the public pages (component `Header` of docs/visual-identity.md). « Catalogue » opens every
 * product, without filter; « Comparer (n) » gives the number of products selected (US-06). Below 900 px,
 * « Catalogue » and the account link are shown as icons, their names read by screen readers: the links fit on one
 * line from 320 px.
 */
export default function Header() {
  return (
    <header className={styles.header}>
      <Container className={styles.inner}>
        <Brand />
        <nav aria-label="Navigation principale">
          <ul className={styles.actions}>
            <li>
              <CatalogueLink className={styles.link} iconClassName={styles.icon} labelClassName={styles.label} />
            </li>
            <li>
              <CompareLink className={styles.compare} />
            </li>
            <li>
              {/* The account link reads the address of the page: rendered in the browser, with a plain
                  « Connexion » link until then. */}
              <Suspense
                fallback={
                  <Link href="/connexion" className={styles.link}>
                    <CircleUserRound aria-hidden="true" className={styles.icon} />
                    <span className={styles.label}>Connexion</span>
                  </Link>
                }
              >
                <AccountLink className={styles.link} iconClassName={styles.icon} labelClassName={styles.label} />
              </Suspense>
            </li>
          </ul>
        </nav>
      </Container>
    </header>
  );
}
