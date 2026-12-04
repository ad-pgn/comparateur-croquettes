import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import formStyles from '../inscription/page.module.scss';
import ForgottenPasswordForm from './ForgottenPasswordForm';

export const metadata = { title: 'Mot de passe oublié' };

/**
 * Reset request page (screen E5c, US-25).
 */
export default function ForgottenPasswordPage() {
  return (
    <Container>
      <div className={formStyles.column}>
        <Breadcrumb
          items={[
            { href: '/', label: 'Accueil' },
            { href: '/connexion', label: 'Connexion' },
            { label: 'Mot de passe oublié' },
          ]}
        />
        <h1>Mot de passe oublié</h1>
        <ForgottenPasswordForm />
      </div>
    </Container>
  );
}
