import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import AccountSettings from './AccountSettings';
import styles from './page.module.scss';

// Private page: not indexed by search engines (docs/architecture.md, section 3).
export const metadata = { title: 'Mes informations', robots: { index: false, follow: false } };

/**
 * « Mes informations » of the member area (screen E6c): change of the email address (US-23) and of the password
 * (US-24), export of the personal data (US-C5).
 */
export default function AccountSettingsPage() {
  return (
    <Container className={styles.page}>
      <Breadcrumb
        items={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-compte', label: 'Mon compte' },
          { label: 'Mes informations' },
        ]}
      />
      <h1>Mes informations</h1>
      <AccountSettings />
    </Container>
  );
}
