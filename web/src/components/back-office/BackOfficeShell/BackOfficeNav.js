'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import styles from './BackOfficeShell.module.scss';

/**
 * Sections of the back office (screen E7).
 */
const SECTIONS = [
  { href: '/back-office/produits', label: 'Produits' },
  { href: '/back-office/marques', label: 'Marques et gammes' },
  { href: '/back-office/referentiels', label: 'Référentiels' },
  { href: '/back-office/enseignes', label: 'Enseignes' },
  { href: '/back-office/releves', label: 'Relevés de prix' },
  { href: '/back-office/imports', label: 'Imports' },
];

/**
 * Side navigation of the back office: sections, back to the site and logout. The current section is announced
 * as the current page (screen E7, annotation 5).
 */
export default function BackOfficeNav() {
  const pathname = usePathname();
  const { signOut } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  // After the logout, the back office itself sends the administrator to the home page (AdminGate).
  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await signOut();
    } catch {
      setLogoutError(true);
      setLoggingOut(false);
    }
  };

  return (
    <nav aria-label="Navigation du back-office" className={styles.nav}>
      <ul className={styles.links}>
        {SECTIONS.map(({ href, label }) => {
          const current = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link href={href} className={styles.link} aria-current={current ? 'page' : undefined}>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <ul className={`${styles.links} ${styles.secondary}`}>
        <li>
          <Link href="/" className={styles.link}>
            Retour au site
          </Link>
        </li>
        <li>
          <button type="button" className={styles.link} onClick={logout} disabled={loggingOut} aria-busy={loggingOut}>
            {loggingOut ? 'Déconnexion…' : 'Se déconnecter'}
          </button>
        </li>
      </ul>
      {logoutError && (
        <p role="alert" className={styles.error}>
          {GENERIC_ERROR_MESSAGE}
        </p>
      )}
    </nav>
  );
}
