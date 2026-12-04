import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import MemberArea from './MemberArea';
import styles from './page.module.scss';

// Private page: not indexed by search engines (docs/architecture.md, section 3).
export const metadata = { title: 'Mon espace', robots: { index: false, follow: false } };

/**
 * Member area (screen E6). Favourites and saved comparisons are added with US-11 and US-13 (milestone M7).
 */
export default function MemberPage() {
  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Mon espace' }]} />
      <h1>Mon espace</h1>
      <MemberArea />
    </Container>
  );
}
