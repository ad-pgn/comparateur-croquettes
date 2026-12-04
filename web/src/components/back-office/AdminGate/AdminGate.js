'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import { backOfficeAccess } from '@/lib/back-office-access';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import { loginPath } from '@/lib/safe-return-path';
import styles from './AdminGate.module.scss';

/**
 * Shows the back office to administrators only (US-15): a visitor without session goes to the login page and comes
 * back afterwards; a member sees `refusal`. The API checks the role again on every request (`/api/admin`), so this
 * component only adapts the display.
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children Back office, for an administrator.
 * @param {import('react').ReactNode} props.refusal Page shown to a logged-in member.
 */
export default function AdminGate({ children, refusal }) {
  const router = useRouter();
  const pathname = usePathname();
  const { status, user } = useAuth();
  // Remembers that the session was open: when it closes, it is a logout, and the administrator goes to the home page.
  const wasAuthenticated = useRef(false);

  useEffect(() => {
    if (status === 'authenticated') {
      wasAuthenticated.current = true;
    }
    const access = backOfficeAccess(status, user, wasAuthenticated.current);
    if (access === 'login') {
      router.replace(loginPath(pathname));
    } else if (access === 'home') {
      router.replace('/');
    }
  }, [status, user, pathname, router]);

  switch (backOfficeAccess(status, user)) {
    case 'granted':
      return children;
    case 'denied':
      return refusal;
    case 'error':
      return (
        <main id="contenu" className={styles.state}>
          <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>
        </main>
      );
    default:
      return (
        <main id="contenu" className={styles.state}>
          <p role="status">Chargement…</p>
        </main>
      );
  }
}
