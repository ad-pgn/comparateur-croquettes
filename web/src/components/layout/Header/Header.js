import { CircleUserRound } from 'lucide-react';
import Link from 'next/link';
import Brand from '../Brand/Brand';
import Container from '../Container/Container';
import styles from './Header.module.scss';

/**
 * Header shared by the public pages (component `Header` of docs/visual-identity.md).
 *
 * @param {object} props
 * @param {'visitor' | 'member'} [props.auth] Visitor: link to the login page; member: link to the member area.
 * @param {number} [props.compareCount] Number of products selected for comparison.
 */
export default function Header({ auth = 'visitor', compareCount = 0 }) {
  const account =
    auth === 'member' ? { href: '/mon-compte', label: 'Mon compte' } : { href: '/connexion', label: 'Connexion' };

  return (
    <header className={styles.header}>
      <Container className={styles.inner}>
        <Brand />
        <nav aria-label="Navigation principale">
          <ul className={styles.actions}>
            <li>
              <Link href="/comparer" className={styles.compare}>
                Comparer ({compareCount})
              </Link>
            </li>
            <li>
              <Link href={account.href} className={styles.account}>
                <CircleUserRound aria-hidden="true" className={styles.icon} />
                {account.label}
              </Link>
            </li>
          </ul>
        </nav>
      </Container>
    </header>
  );
}
