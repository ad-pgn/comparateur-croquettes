import { CircleUserRound } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import CompareLink from '@/components/comparison/CompareLink';
import Brand from '../Brand/Brand';
import Container from '../Container/Container';
import AccountLink from './AccountLink';
import styles from './Header.module.scss';

/**
 * Header shared by the public pages (component `Header` of docs/visual-identity.md). « Comparer (n) » gives the
 * number of products selected (US-06).
 */
export default function Header() {
  return (
    <header className={styles.header}>
      <Container className={styles.inner}>
        <Brand />
        <nav aria-label="Navigation principale">
          <ul className={styles.actions}>
            <li>
              <CompareLink className={styles.compare} />
            </li>
            <li>
              {/* The account link reads the address of the page: rendered in the browser, with a plain
                  « Connexion » link until then. */}
              <Suspense
                fallback={
                  <Link href="/connexion" className={styles.account}>
                    <CircleUserRound aria-hidden="true" className={styles.icon} />
                    Connexion
                  </Link>
                }
              >
                <AccountLink className={styles.account} iconClassName={styles.icon} />
              </Suspense>
            </li>
          </ul>
        </nav>
      </Container>
    </header>
  );
}
