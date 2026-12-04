import { Suspense } from 'react';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import formStyles from '../inscription/page.module.scss';
import LoginForm from './LoginForm';

export const metadata = { title: 'Connexion' };

/**
 * Login page (screen E5a, US-10).
 */
export default function LoginPage() {
  return (
    <Container>
      <div className={formStyles.column}>
        <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Connexion' }]} />
        <h1>Connexion</h1>
        {/* The form reads the page to go back to in the address (?retour=…). */}
        <Suspense>
          <LoginForm />
        </Suspense>
      </div>
    </Container>
  );
}
