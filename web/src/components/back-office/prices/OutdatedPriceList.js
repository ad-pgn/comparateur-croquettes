'use client';

import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import DataTable from '@/components/ui/DataTable/DataTable';
import Pagination from '@/components/ui/Pagination/Pagination';
import { ApiError, apiRequest } from '@/lib/api-client';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import { listHref } from '@/lib/list-params';
import { formatDay, formatPricePerKg, formatWeight } from '@/lib/prices';
import PageHeader from '../PageHeader/PageHeader';
import styles from '../products/Products.module.scss';

const DEFAULTS = { page: 1, sort: 'recordedOn' };

const COLUMNS = [
  {
    key: 'product',
    label: 'Produit',
    rowHeader: true,
    render: (record) => (
      <>
        <Link href={`/back-office/produits/${record.product.id}#section-releves`}>{record.product.name}</Link>
        <span className={styles.secondary}>
          {record.product.brand.name} · {record.product.productLine.name}
        </span>
      </>
    ),
  },
  { key: 'packaging', label: 'Format', render: (record) => formatWeight(record.packaging.netWeightG) },
  { key: 'seller', label: 'Enseigne', render: (record) => record.seller.name },
  { key: 'recordedOn', label: 'Relevé le', sortField: 'recordedOn', render: (record) => formatDay(record.recordedOn) },
  { key: 'pricePerKg', label: 'Prix au kilo', render: (record) => formatPricePerKg(record.pricePerKg) },
];

/**
 * Price records to update (US-19, RG-06): for each package size and seller, the latest record when it is older
 * than 90 days. Archived products are left out. The oldest come first.
 */
export default function OutdatedPriceList() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { markSignedOut } = useAuth();
  const current = Object.fromEntries(
    ['sort', 'page'].filter((name) => searchParams.has(name)).map((name) => [name, searchParams.get(name)]),
  );
  const query = new URLSearchParams({ outdated: 'true', sort: DEFAULTS.sort, ...current }).toString();
  const [result, setResult] = useState({ key: null, items: [], meta: null, error: null });

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/admin/price-records?${query}`, { signal: controller.signal })
      .then((body) => setResult({ key: query, items: body.data, meta: body.meta, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          markSignedOut();
          return;
        }
        setResult({
          key: query,
          items: [],
          meta: null,
          error: error instanceof TypeError ? NETWORK_ERROR_MESSAGE : GENERIC_ERROR_MESSAGE,
        });
      });
    return () => controller.abort();
  }, [query, markSignedOut]);

  return (
    <div className={styles.page}>
      <PageHeader title="Relevés de prix à actualiser" />
      <p>
        Pour chaque format et chaque enseigne, le dernier relevé quand il date de plus de 90 jours (RG-06). Un nouveau
        relevé, saisi sur la fiche du produit, le retire de cette liste.
      </p>
      <section aria-labelledby="titre-releves" aria-busy={result.key !== query} className={styles.listSection}>
        <h2 id="titre-releves" className="visually-hidden">
          Liste des relevés à actualiser
        </h2>
        {result.error ? (
          <Alert variant="error">{result.error}</Alert>
        ) : result.meta === null ? (
          <p role="status">Chargement…</p>
        ) : (
          <>
            <p className={styles.count}>
              {result.meta.totalItems > 1
                ? `${result.meta.totalItems} relevés à actualiser`
                : `${result.meta.totalItems} relevé à actualiser`}
            </p>
            <DataTable
              caption="Relevés de prix à actualiser"
              captionHidden
              columns={COLUMNS}
              rows={result.items}
              sort={current.sort ?? DEFAULTS.sort}
              sortHref={(sort) => listHref(pathname, current, { sort }, DEFAULTS)}
              emptyMessage="Aucun relevé à actualiser : tous les prix datent de moins de 90 jours."
            />
            <Pagination
              page={result.meta.page}
              totalPages={result.meta.totalPages}
              hrefFor={(page) => listHref(pathname, current, { page }, DEFAULTS)}
            />
          </>
        )}
      </section>
    </div>
  );
}
