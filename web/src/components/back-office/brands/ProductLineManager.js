'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import { ApiError, apiRequest } from '@/lib/api-client';
import { BRAND_FIELD_MESSAGES, PRODUCT_LINES } from '@/lib/brands';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import ListManager from '../lists/ListManager';
import styles from '../lists/Lists.module.scss';

/**
 * Product lines of one brand (US-16). The brand is read first, for the title of the page; the list then only shows
 * its lines, and a new line is created in this brand.
 *
 * @param {object} props
 * @param {string} props.brandId From the address.
 */
export default function ProductLineManager({ brandId }) {
  const { markSignedOut } = useAuth();
  const [state, setState] = useState({ brand: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/admin/brands/${brandId}`, { signal: controller.signal })
      .then(({ data }) => setState({ brand: data, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          markSignedOut();
          return;
        }
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 400);
        setState({
          brand: null,
          error: notFound
            ? 'Cette marque n’existe pas ou a été supprimée.'
            : error instanceof TypeError
              ? NETWORK_ERROR_MESSAGE
              : GENERIC_ERROR_MESSAGE,
        });
      });
    return () => controller.abort();
  }, [brandId, markSignedOut]);

  const back = (
    <p>
      <Link href="/back-office/marques" className={styles.inlineLink}>
        ← Toutes les marques
      </Link>
    </p>
  );

  if (state.error) {
    return (
      <div className={styles.page}>
        <h1>Gammes</h1>
        <Alert variant="error">{state.error}</Alert>
        {back}
      </div>
    );
  }
  if (!state.brand) {
    return <p role="status">Chargement…</p>;
  }

  return (
    <ListManager
      definition={{ ...PRODUCT_LINES, title: `Gammes de ${state.brand.name}` }}
      title={state.brand.name}
      navigation={back}
      fixedQuery={{ brand: String(state.brand.id) }}
      extraBody={{ brandId: state.brand.id }}
      fieldMessages={BRAND_FIELD_MESSAGES}
    />
  );
}
