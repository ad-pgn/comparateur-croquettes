import PageHeader from '@/components/back-office/PageHeader/PageHeader';
import styles from './page.module.scss';

export const metadata = { title: 'Produits' };

/**
 * Products of the back office (screen E7). The list, its filters and its actions are added with the catalogue
 * management (US-17 and US-21).
 */
export default function BackOfficeProductsPage() {
  return (
    <div className={styles.page}>
      <PageHeader title="Produits" />
      <p>La liste des produits sera disponible prochainement.</p>
    </div>
  );
}
