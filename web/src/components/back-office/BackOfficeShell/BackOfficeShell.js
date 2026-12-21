import Image from 'next/image';
import Link from 'next/link';
import badge from '@/assets/brand-badge.png';
import BackOfficeNav from './BackOfficeNav';
import styles from './BackOfficeShell.module.scss';

/**
 * Frame of the back office (screen E7): side navigation and main content. Designed for desktop, where the navigation
 * stays on the side while the page scrolls; on a narrow screen, the navigation is placed above the content.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 */
export default function BackOfficeShell({ children }) {
  return (
    <div className={styles.shell}>
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <aside className={styles.sidebar}>
        <Link href="/" className={styles.brand} aria-label="comparateur-croquettes — accueil du site">
          {/* Decorative: the link already has an accessible name. */}
          <Image src={badge} alt="" width={48} height={48} className={styles.badge} priority />
        </Link>
        <p className={styles.title}>Back-office</p>
        <BackOfficeNav />
      </aside>
      <main id="contenu" tabIndex={-1} className={styles.main}>
        {children}
      </main>
    </div>
  );
}
