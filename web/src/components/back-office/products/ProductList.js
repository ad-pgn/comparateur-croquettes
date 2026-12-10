'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import DataTable from '@/components/ui/DataTable/DataTable';
import Pagination from '@/components/ui/Pagination/Pagination';
import Select from '@/components/ui/Select/Select';
import StatusMessage from '@/components/ui/StatusMessage/StatusMessage';
import Tag from '@/components/ui/Tag/Tag';
import TextField from '@/components/ui/TextField/TextField';
import { ApiError, apiRequest } from '@/lib/api-client';
import { clearFlash, peekFlash } from '@/lib/flash';
import { GENERIC_ERROR_MESSAGE, NETWORK_ERROR_MESSAGE } from '@/lib/form-errors';
import { listHref } from '@/lib/list-params';
import { formatDate, PRODUCT_STATUSES, statusLabel, verificationLabel } from '@/lib/products';
import PageHeader from '../PageHeader/PageHeader';
import styles from './Products.module.scss';

const LIST_PARAMS = ['q', 'status', 'brand', 'sort', 'page'];
const DEFAULTS = { page: 1, sort: '-updatedAt' };

const COLUMNS = [
  {
    key: 'name',
    label: 'Produit',
    sortField: 'name',
    rowHeader: true,
    render: (product) => (
      <>
        <Link href={`/back-office/produits/${product.id}`}>{product.name}</Link>
        <span className={styles.secondary}>
          {product.brand.name} · {product.productLine.name}
        </span>
      </>
    ),
  },
  {
    key: 'status',
    label: 'Statut',
    render: (product) => (
      <span className={styles.tags}>
        <Tag>{statusLabel(product.status)}</Tag>
        <Tag>{verificationLabel(product.verificationStatus)}</Tag>
      </span>
    ),
  },
  {
    key: 'updatedAt',
    label: 'Mis à jour le',
    sortField: 'updatedAt',
    render: (product) => formatDate(product.updatedAt),
  },
];

/**
 * Products of the back office (screen E7, US-17): every product, whatever its status, with the filters of the
 * screen. The filters, the sort and the page are in the address.
 */
export default function ProductList() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { markSignedOut } = useAuth();
  const [message] = useState(peekFlash);
  useEffect(clearFlash, []);

  const current = Object.fromEntries(
    LIST_PARAMS.filter((name) => searchParams.has(name)).map((name) => [name, searchParams.get(name)]),
  );
  const query = new URLSearchParams(current).toString();
  const [result, setResult] = useState({ key: null, items: [], meta: null, error: null });
  const [brands, setBrands] = useState([]);

  useEffect(() => {
    const controller = new AbortController();
    apiRequest(`/admin/products${query ? `?${query}` : ''}`, { signal: controller.signal })
      .then((body) => setResult({ key: query, items: body.data, meta: body.meta, error: null }))
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 401) {
          markSignedOut();
          return;
        }
        const invalid = error instanceof ApiError && error.status === 400;
        setResult({
          key: query,
          items: [],
          meta: null,
          error: invalid
            ? 'L’adresse de cette liste contient un paramètre non valide.'
            : error instanceof TypeError
              ? NETWORK_ERROR_MESSAGE
              : GENERIC_ERROR_MESSAGE,
        });
      });
    return () => controller.abort();
  }, [query, markSignedOut]);

  // Brands of the filter: those of the form choices.
  useEffect(() => {
    const controller = new AbortController();
    apiRequest('/admin/products/form-options', { signal: controller.signal })
      .then(({ data }) => setBrands(data.brands))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const filter = (event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    router.push(
      listHref(
        pathname,
        current,
        { q: data.get('q').trim(), status: data.get('status'), brand: data.get('brand') },
        DEFAULTS,
      ),
    );
  };

  const loading = result.key !== query;
  const filtered = Boolean(current.q || current.status || current.brand);

  return (
    <div className={styles.page}>
      <PageHeader
        title="Produits"
        actions={
          <>
            <Button href="/back-office/imports" variant="secondary">
              Importer par code-barres
            </Button>
            <Button href="/back-office/produits/nouveau">Nouveau produit</Button>
          </>
        }
      />
      <StatusMessage>{message}</StatusMessage>

      <form role="search" aria-label="Filtrer les produits" className={styles.filters} onSubmit={filter}>
        <TextField
          key={`q-${current.q ?? ''}`}
          label="Rechercher un produit"
          name="q"
          type="search"
          defaultValue={current.q ?? ''}
          minLength={2}
          autoComplete="off"
        />
        <Select
          key={`status-${current.status ?? ''}`}
          label="Statut"
          name="status"
          placeholder="Tous"
          options={PRODUCT_STATUSES}
          defaultValue={current.status ?? ''}
        />
        <Select
          key={`brand-${current.brand ?? ''}-${brands.length}`}
          label="Marque"
          name="brand"
          placeholder="Toutes"
          options={brands.map((brand) => ({ value: String(brand.id), label: brand.name }))}
          defaultValue={current.brand ?? ''}
        />
        <Button type="submit" variant="secondary">
          Filtrer
        </Button>
        {filtered && (
          <Link href={pathname} className={styles.reset}>
            Effacer les filtres
          </Link>
        )}
      </form>

      <section aria-labelledby="titre-produits" aria-busy={loading} className={styles.listSection}>
        <h2 id="titre-produits" className="visually-hidden">
          Liste des produits
        </h2>
        {result.error ? (
          <>
            <Alert variant="error">{result.error}</Alert>
            <p>
              <Link href={pathname}>Revenir au début de la liste</Link>
            </p>
          </>
        ) : result.meta === null ? (
          <p role="status">Chargement…</p>
        ) : (
          <>
            <p className={styles.count}>
              {result.meta.totalItems > 1 ? `${result.meta.totalItems} produits` : `${result.meta.totalItems} produit`}
            </p>
            <DataTable
              caption="Produits"
              captionHidden
              columns={COLUMNS}
              rows={result.items}
              sort={current.sort ?? DEFAULTS.sort}
              sortHref={(sort) => listHref(pathname, current, { sort }, DEFAULTS)}
              emptyMessage={filtered ? 'Aucun produit ne correspond à ces filtres.' : 'Aucun produit pour le moment.'}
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
