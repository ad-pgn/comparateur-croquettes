import Link from 'next/link';
import Container from '@/components/layout/Container/Container';
import styles from './AccessDenied.module.scss';

/**
 * Page shown to a logged-in member who opens a back-office address (US-15). It reveals nothing of the back office.
 */
export default function AccessDenied() {
  return (
    <Container className={styles.page}>
      <h1>Accès refusé</h1>
      <p className={styles.lead}>Cette partie du site est réservée aux administrateurs.</p>
      <ul className={styles.links}>
        <li>
          <Link href="/mon-compte">Retour à mon compte</Link>
        </li>
        <li>
          <Link href="/">Retour à l’accueil</Link>
        </li>
      </ul>
    </Container>
  );
}
