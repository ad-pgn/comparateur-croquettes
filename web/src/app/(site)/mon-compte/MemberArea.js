'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import SavedComparisons from '@/components/comparison/SavedComparisons';
import FavoriteList from '@/components/favorites/FavoriteList';
import SavedSearches from '@/components/search/SavedSearches';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import DeleteAccount from './DeleteAccount';
import styles from './page.module.scss';

/**
 * Content of the member area: email address, favourites (US-11), saved comparisons (US-13) and searches (US-C1),
 * logout, deletion of the account (US-14). The API decides whether the visitor is logged in (`GET /api/auth/me`): without session, the
 * visitor is sent to the login page, then brought back here.
 */
export default function MemberArea() {
  const router = useRouter();
  const { status, user, signOut, markSignedOut } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState(false);

  useEffect(() => {
    // After a logout or a deletion, the member leaves for the home page, not for the login page.
    if (status === 'anonymous' && !loggingOut) {
      router.replace(`/connexion?retour=${encodeURIComponent('/mon-compte')}`);
    }
  }, [status, loggingOut, router]);

  const logout = async () => {
    setLoggingOut(true);
    setLogoutError(false);
    try {
      await signOut();
      router.replace('/');
    } catch {
      setLogoutError(true);
      setLoggingOut(false);
    }
  };

  // The account is deleted and the sessions closed by the API: home page, with the confirmation (E6b, annotation 4).
  const accountDeleted = () => {
    setLoggingOut(true);
    markSignedOut();
    router.replace('/?compte=supprime');
  };

  if (status === 'unknown') {
    return <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>;
  }
  if (status !== 'authenticated') {
    return <p role="status">Chargement de votre compte…</p>;
  }

  return (
    <>
      <section className={styles.section} aria-labelledby="mes-informations">
        <h2 id="mes-informations">Mes informations</h2>
        <p>{user.email}</p>
        {user.role === 'member' && (
          <Button variant="secondary" href="/mon-compte/informations" fullWidth>
            Modifier mes informations
          </Button>
        )}
      </section>
      {user.role === 'member' && (
        <>
          <FavoriteList sectionClassName={styles.section} />
          <SavedComparisons sectionClassName={styles.section} />
          <SavedSearches sectionClassName={styles.section} />
        </>
      )}
      {/* Shown to administrators only (screen E6, annotation 1); the back office checks the role again. */}
      {user.role === 'admin' && (
        <section className={styles.section} aria-labelledby="administration">
          <h2 id="administration">Administration</h2>
          <Button variant="secondary" href="/back-office" fullWidth>
            Accéder au back-office
          </Button>
        </section>
      )}
      <div className={`${styles.section} ${styles.logout}`}>
        {logoutError && <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>}
        <Button variant="secondary" fullWidth onClick={logout} loading={loggingOut} loadingLabel="Déconnexion…">
          Se déconnecter
        </Button>
      </div>
      {user.role === 'member' && <DeleteAccount onDeleted={accountDeleted} />}
    </>
  );
}
