'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import Alert from '@/components/ui/Alert/Alert';
import { ApiError, apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE } from '@/lib/form-errors';

/**
 * Content of the member area. The API decides whether the visitor is logged in (`GET /api/auth/me`):
 * without session, the visitor is sent to the login page, then brought back here.
 */
export default function MemberArea() {
  const router = useRouter();
  const [state, setState] = useState({ status: 'loading' });

  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/auth/me', { signal: controller.signal })
      .then(({ data }) => setState({ status: 'ready', user: data }))
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          router.replace(`/connexion?retour=${encodeURIComponent('/mon-compte')}`);
        } else if (error.name !== 'AbortError') {
          setState({ status: 'error' });
        }
      });
    return () => controller.abort();
  }, [router]);

  if (state.status === 'loading') {
    return <p role="status">Chargement de votre espace…</p>;
  }
  if (state.status === 'error') {
    return <Alert variant="error">{GENERIC_ERROR_MESSAGE}</Alert>;
  }
  return (
    <p>
      Vous êtes connecté avec l’adresse <strong>{state.user.email}</strong>.
    </p>
  );
}
