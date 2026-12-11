import Container from '@/components/layout/Container/Container';
import SearchForm from '@/components/search/SearchForm';
import styles from './page.module.scss';

/**
 * Home page (screen E1): the search leads to the results (E2) with the text typed (annotation 1). The quick access
 * by life stage and size is added with the filters (US-02).
 */
export default function HomePage() {
  return (
    <Container>
      <section className={styles.intro} aria-labelledby="titre-accueil">
        <h1 id="titre-accueil">Comparez les croquettes de votre chien</h1>
        <p className={styles.lead}>
          Composition, constituants analytiques et prix au kilo : mettez jusqu’à quatre croquettes côte à côte, avec la
          source et la date de chaque information.
        </p>
        <SearchForm />
      </section>
    </Container>
  );
}
