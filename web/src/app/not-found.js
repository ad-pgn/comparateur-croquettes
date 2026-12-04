import Link from 'next/link';
import Container from '@/components/layout/Container/Container';
import SiteShell from '@/components/layout/SiteShell/SiteShell';
import styles from './not-found.module.scss';

export const metadata = { title: 'Page introuvable' };

/**
 * 404 page, for every unknown address (outside any group of routes, hence its own frame).
 */
export default function NotFound() {
  return (
    <SiteShell>
      <Container>
        <section className={styles.intro} aria-labelledby="titre-introuvable">
          <h1 id="titre-introuvable">Page introuvable</h1>
          <p className={styles.lead}>Cette page n’existe pas ou n’est pas encore disponible.</p>
          <p>
            <Link href="/">Retour à l’accueil</Link>
          </p>
        </section>
      </Container>
    </SiteShell>
  );
}
