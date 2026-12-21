import Link from 'next/link';
import { connection } from 'next/server';
import Container from '@/components/layout/Container/Container';
import SearchForm from '@/components/search/SearchForm';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import { getFilterOptions } from '@/lib/public-products';
import { RESULTS_PATH } from '@/lib/search';
import styles from './page.module.scss';

/**
 * Choices of the quick access, read from the API at each visit: they come from the reference lists managed in the
 * back office (E1, annotation 2). Without the API, the page stays usable without them.
 */
async function quickAccess() {
  await connection();
  try {
    const { lifeStage, bodySize } = await getFilterOptions();
    return [
      { id: 'stade', title: 'Par stade de vie', param: 'stade', choices: lifeStage },
      { id: 'gabarit', title: 'Par gabarit', param: 'gabarit', choices: bodySize },
    ];
  } catch {
    return [];
  }
}

/**
 * Home page (screen E1): the search leads to the results (E2) with the text typed (annotation 1); each quick access
 * tag leads to the results already filtered (annotation 2), « Voir toutes les croquettes » to the whole catalogue.
 * After the deletion of an account, `?compte=supprime` shows its confirmation (US-14, E6b annotation 4).
 */
export default async function HomePage({ searchParams }) {
  const [groups, params] = await Promise.all([quickAccess(), searchParams]);

  return (
    <Container className={styles.page}>
      {params.compte === 'supprime' && <Alert variant="success">Votre compte a été supprimé.</Alert>}
      <section className={styles.intro} aria-labelledby="titre-accueil">
        <h1 id="titre-accueil">Comparez les croquettes de votre chien</h1>
        <p className={styles.lead}>
          Composition, constituants analytiques et prix au kilo : mettez jusqu’à quatre croquettes côte à côte, avec la
          source et la date de chaque information.
        </p>
        <SearchForm />
      </section>

      {groups.length > 0 && (
        <div className={styles.quick}>
          {groups.map((group) => (
            <section key={group.id} aria-labelledby={`acces-${group.id}`}>
              <h2 id={`acces-${group.id}`} className={styles.quickTitle}>
                {group.title}
              </h2>
              <ul className={styles.tags}>
                {group.choices.map((choice) => (
                  <li key={choice.id}>
                    <Link href={`${RESULTS_PATH}?${group.param}=${choice.id}`} className={styles.tag}>
                      {choice.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <p>
        <Button href={RESULTS_PATH} variant="secondary">
          Voir toutes les croquettes
        </Button>
      </p>

      <section aria-labelledby="titre-etapes">
        <h2 id="titre-etapes">Comment ça marche ?</h2>
        <ol className={styles.steps}>
          <li>
            <h3>1. Chercher</h3>
            <p>Filtrez selon l’âge, la taille et les besoins de votre chien.</p>
          </li>
          <li>
            <h3>2. Comparer</h3>
            <p>Mettez jusqu’à quatre produits côte à côte, prix au kilo compris.</p>
          </li>
          <li>
            <h3>3. Vérifier les sources</h3>
            <p>Chaque information indique sa source et sa date de relevé.</p>
          </li>
        </ol>
      </section>
    </Container>
  );
}
