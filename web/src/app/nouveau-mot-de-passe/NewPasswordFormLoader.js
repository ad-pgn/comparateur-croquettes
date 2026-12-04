'use client';

import dynamic from 'next/dynamic';

/**
 * Loads the new password form in the browser only: the token is in the part of the address after `#`, which the
 * server never receives.
 */
const NewPasswordForm = dynamic(() => import('./NewPasswordForm'), {
  ssr: false,
  loading: () => <p role="status">Chargement…</p>,
});

export default NewPasswordForm;
