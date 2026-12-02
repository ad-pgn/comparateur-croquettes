import Link from 'next/link';
import Container from '@/components/layout/Container/Container';
import styles from './page.module.scss';

export const metadata = { title: 'Page introuvable' };

/**
 * 404 page, shown inside the common layout.
 */
export default function NotFound() {
  return (
    <Container>
      <section className={styles.intro} aria-labelledby="titre-introuvable">
        <h1 id="titre-introuvable">Page introuvable</h1>
        <p className={styles.lead}>Cette page n’existe pas ou n’est pas encore disponible.</p>
        <p>
          <Link href="/">Retour à l’accueil</Link>
        </p>
      </section>
    </Container>
  );
}
