import Comparator from '@/components/comparison/Comparator';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import { MIN_COMPARISON, readCompareIds } from '@/lib/comparison';
import { getComparison } from '@/lib/public-products';
import styles from './page.module.scss';

// The products compared depend on each visitor: nothing for search engines to index.
export const metadata = { title: 'Comparer des croquettes', robots: { index: false, follow: true } };

/**
 * Comparator (screen E4, US-06, US-07): `/comparer?produits=12,15,21`. The server reads the products of the address
 * (2 to 4), so that a comparison can be shared with a link; the rest happens in the browser (`Comparator`).
 */
export default async function ComparePage({ searchParams }) {
  const ids = readCompareIds((await searchParams).produits);
  let comparison = null;
  let failed = false;
  if (ids.length >= MIN_COMPARISON) {
    try {
      comparison = await getComparison(ids);
    } catch {
      failed = true;
    }
  }
  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Comparateur' }]} />
      <Comparator comparison={comparison} failed={failed} />
    </Container>
  );
}
