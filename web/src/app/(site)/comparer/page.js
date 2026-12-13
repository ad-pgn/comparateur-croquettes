import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import SelectionList from '@/components/comparison/SelectionList';
import styles from './page.module.scss';

// The selection depends on each visitor (kept in the browser): nothing for search engines to index.
export const metadata = { title: 'Comparer des croquettes', robots: { index: false, follow: true } };

/**
 * Comparator (screen E4). US-06: the products selected, which can be removed, and the invitation to add some.
 * The comparison table is added with US-07.
 */
export default function ComparePage() {
  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Comparer' }]} />
      <h1>Comparer des croquettes</h1>
      <SelectionList />
    </Container>
  );
}
