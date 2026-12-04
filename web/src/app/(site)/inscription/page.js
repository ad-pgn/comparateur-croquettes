import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import RegisterForm from './RegisterForm';
import styles from './page.module.scss';

export const metadata = { title: 'Créer un compte' };

/**
 * Registration page (screen E5b, US-09).
 */
export default function RegisterPage() {
  return (
    <Container>
      <div className={styles.column}>
        <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: 'Créer un compte' }]} />
        <h1>Créer un compte</h1>
        <RegisterForm />
      </div>
    </Container>
  );
}
