import Link from 'next/link';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import ProductCard from '@/components/search/ProductCard';
import SearchForm from '@/components/search/SearchForm';
import SortSelect from '@/components/search/SortSelect';
import styles from '@/components/search/Search.module.scss';
import Pagination from '@/components/ui/Pagination/Pagination';
import { searchPublishedProducts } from '@/lib/public-products';
import { RESULTS_PATH, readSearchParams, resultsLabel, searchHref } from '@/lib/search';

export const metadata = {
  title: 'Croquettes pour chiens',
  description:
    'Recherchez des croquettes pour chiens par nom ou par marque, et triez-les par prix au kilo ou par taux de protéines.',
  alternates: { canonical: RESULTS_PATH },
};

/**
 * Results page (screen E2, US-01 and US-04): `/croquettes?q=maxi&tri=prix&page=2`. Rendered on the server from the
 * address, so that a search can be shared and works without JavaScript. Only published products are listed.
 */
export default async function ResultsPage({ searchParams }) {
  const params = readSearchParams(await searchParams);
  const { q, tri, page, error, apiQuery } = params;
  const result = apiQuery ? await searchPublishedProducts(apiQuery) : null;

  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Croquettes' }]} />
      <h1>Croquettes pour chiens</h1>
      <SearchForm defaultValue={q} error={error ?? undefined} tri={tri} />

      {result && (
        <>
          <div className={styles.toolbar}>
            {/* Announced by screen readers when it changes (E2, annotation 4). */}
            <p role="status" className={styles.count}>
              {resultsLabel(result.meta.totalItems)}
              {q && <span className="visually-hidden"> pour « {q} »</span>}
            </p>
            {result.meta.totalItems > 1 && <SortSelect q={q} tri={tri} />}
          </div>

          {result.data.length > 0 && (
            <ul className={styles.grid}>
              {result.data.map((product) => (
                <li key={product.id}>
                  <ProductCard product={product} />
                </li>
              ))}
            </ul>
          )}
          {result.meta.totalItems === 0 && (
            <div className={styles.empty}>
              <p>
                <strong>Aucun produit ne correspond à votre recherche.</strong>
              </p>
              <p>Vérifiez l’orthographe, ou essayez un autre nom ou une autre marque.</p>
              {q && <Link href={RESULTS_PATH}>Voir toutes les croquettes</Link>}
            </div>
          )}
          {result.meta.totalItems > 0 && result.data.length === 0 && (
            <div className={styles.empty}>
              <p>Cette page n’existe pas : la recherche compte {result.meta.totalPages} page(s).</p>
              <Link href={searchHref(params, { page: 1 })}>Revenir à la première page</Link>
            </div>
          )}

          <Pagination
            page={page}
            totalPages={result.meta.totalPages}
            hrefFor={(number) => searchHref(params, { page: number })}
            label="Pages de résultats"
          />
        </>
      )}
    </Container>
  );
}
