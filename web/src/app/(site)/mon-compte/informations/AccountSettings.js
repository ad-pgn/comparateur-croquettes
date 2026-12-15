'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';
import DataExport from './DataExport';
import EmailChangeForm from './EmailChangeForm';
import PasswordChangeForm from './PasswordChangeForm';

/**
 * Content of « Mes informations » (screen E6c): forms of a member, and the export of the personal data (US-C5). Without session, the visitor is sent to the
 * login page, then brought back here. An administrator account is not changed here (the routes are for members).
 */
export default function AccountSettings() {
  const router = useRouter();
  const { status, user } = useAuth();

  useEffect(() => {
    if (status === 'anonymous') {
      router.replace(`/connexion?retour=${encodeURIComponent('/mon-compte/informations')}`);
    }
  }, [status, router]);

  if (status === 'unknown') {
    return <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>;
  }
  if (status !== 'authenticated') {
    return <p role="status">Chargement de votre compte…</p>;
  }
  if (user.role !== 'member') {
    return (
      <>
        <p>Les informations d’un compte administrateur ne se modifient pas depuis le site.</p>
        <p>
          <Button variant="secondary" href="/mon-compte">
            Retour à mon compte
          </Button>
        </p>
      </>
    );
  }
  return (
    <>
      <EmailChangeForm />
      <PasswordChangeForm />
      <DataExport />
    </>
  );
}
