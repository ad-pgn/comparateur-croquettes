import Link from 'next/link';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import ProductCard from '@/components/search/ProductCard';
import SaveSearch from '@/components/search/SaveSearch';
import SearchForm from '@/components/search/SearchForm';
import SortSelect from '@/components/search/SortSelect';
import styles from '@/components/search/Search.module.scss';
import ActiveFilters from '@/components/search/filters/ActiveFilters';
import MobileFilters from '@/components/search/filters/MobileFilters';
import SidebarFilters from '@/components/search/filters/SidebarFilters';
import Pagination from '@/components/ui/Pagination/Pagination';
import Alert from '@/components/ui/Alert/Alert';
import { EXCLUSION_WARNING, emptyFilters, exclusionCount } from '@/lib/filters';
import { getExcludedItems, getFilterOptions, searchPublishedProducts } from '@/lib/public-products';
import { canSaveSearch, searchCriteria } from '@/lib/saved-search';
import { RESULTS_PATH, hasFilters, readSearchParams, resultsLabel, searchHref } from '@/lib/search';

export const metadata = {
  title: 'Croquettes pour chiens',
  description:
    'Recherchez des croquettes pour chiens par nom ou par marque, filtrez-les selon votre chien et triez-les par prix au kilo ou par taux de protéines.',
  alternates: { canonical: RESULTS_PATH },
};

/**
 * Results page (screen E2, US-01 to US-04): `/croquettes?q=maxi&stade=2&tri=prix&page=2`. Rendered on the
 * server from the address, so that a search can be shared and works without JavaScript. Only published products
 * are listed; filters in a column on a wide screen, in a panel on a narrow one (E2b). A member can save the search
 * (US-C1).
 */
export default async function ResultsPage({ searchParams }) {
  const params = readSearchParams(await searchParams);
  const { q, tri, page, filters, error, apiQuery } = params;
  const current = { q, tri, filters };
  const [result, choices, excludedItems] = await Promise.all([
    apiQuery ? searchPublishedProducts(apiQuery) : null,
    getFilterOptions(),
    getExcludedItems(filters),
  ]);
  const options = { ...choices, ...excludedItems };
  const filtered = hasFilters(filters);

  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Croquettes' }]} />
      <h1>Croquettes pour chiens</h1>
      <SearchForm defaultValue={q} error={error ?? undefined} tri={tri} filters={filters} />

      <div className={styles.layout}>
        <SidebarFilters key={searchHref(current, {})} current={current} options={options} />

        <div className={styles.results}>
          {result && (
            <>
              <div className={styles.toolbar}>
                <MobileFilters
                  key={searchHref(current, {})}
                  current={current}
                  options={options}
                  totalItems={result.meta.totalItems}
                />
                {result.meta.totalItems > 1 && <SortSelect current={current} />}
              </div>
              <ActiveFilters current={current} options={options} />
              {/* A new search starts without the message of the previous saving. */}
              {canSaveSearch(current) && (
                <SaveSearch key={searchHref(current, {})} criteria={searchCriteria(current)} />
              )}
              {/* RG-14: shown as long as an exclusion is active, whatever the open sections. */}
              {exclusionCount(filters) > 0 && (
                <Alert variant="warning" live={false}>
                  {EXCLUSION_WARNING}
                </Alert>
              )}
              {/* Announced by screen readers at each change of search or filter (E2, annotation 4). */}
              <p role="status" className={styles.count}>
                {resultsLabel(result.meta.totalItems)}
                {q && <span className="visually-hidden"> pour « {q} »</span>}
              </p>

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
                  <p>
                    {filtered
                      ? 'Essayez de retirer un filtre.'
                      : 'Vérifiez l’orthographe, ou essayez un autre nom ou une autre marque.'}
                  </p>
                  {filtered ? (
                    <Link href={searchHref(current, { filters: emptyFilters() })}>Retirer tous les filtres</Link>
                  ) : (
                    q && <Link href={RESULTS_PATH}>Voir toutes les croquettes</Link>
                  )}
                </div>
              )}
              {result.meta.totalItems > 0 && result.data.length === 0 && (
                <div className={styles.empty}>
                  <p>Cette page n’existe pas : la recherche compte {result.meta.totalPages} page(s).</p>
                  <Link href={searchHref(current, { page: 1 })}>Revenir à la première page</Link>
                </div>
              )}

              <Pagination
                page={page}
                totalPages={result.meta.totalPages}
                hrefFor={(number) => searchHref(current, { page: number })}
                label="Pages de résultats"
              />
            </>
          )}
        </div>
      </div>
    </Container>
  );
}
