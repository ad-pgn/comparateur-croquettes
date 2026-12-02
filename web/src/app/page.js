import Container from '@/components/layout/Container/Container';
import styles from './page.module.scss';

/**
 * Home page (screen E1). Search and quick access are added with the search user stories (milestone M3).
 */
export default function HomePage() {
  return (
    <Container>
      <section className={styles.intro} aria-labelledby="titre-accueil">
        <h1 id="titre-accueil">Comparez les croquettes de votre chien</h1>
        <p className={styles.lead}>
          Composition, constituants analytiques et prix au kilo : mettez jusqu’à quatre croquettes côte à côte, avec
          la source et la date de chaque information.
        </p>
      </section>
    </Container>
  );
}
