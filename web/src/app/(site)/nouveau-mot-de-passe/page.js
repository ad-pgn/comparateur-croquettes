import Container from '@/components/layout/Container/Container';
import formStyles from '../inscription/page.module.scss';
import NewPasswordForm from './NewPasswordFormLoader';

// Reached only through the link of the email: not indexed by search engines.
export const metadata = { title: 'Choisir un nouveau mot de passe', robots: { index: false, follow: false } };

/**
 * New password page (screen E5d, US-25).
 */
export default function NewPasswordPage() {
  return (
    <Container>
      <div className={formStyles.column}>
        <h1>Choisir un nouveau mot de passe</h1>
        <NewPasswordForm />
      </div>
    </Container>
  );
}
