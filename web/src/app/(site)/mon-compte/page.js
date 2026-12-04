import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import MemberArea from './MemberArea';
import styles from './page.module.scss';

// Private page: not indexed by search engines (docs/architecture.md, section 3).
export const metadata = { title: 'Mon compte', robots: { index: false, follow: false } };

/**
 * Member area (screen E6). Favourites, saved comparisons and account changes are added with the member area
 * user stories (milestone M7).
 */
export default function MemberPage() {
  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Mon compte' }]} />
      <h1>Mon compte</h1>
      <MemberArea />
    </Container>
  );
}
