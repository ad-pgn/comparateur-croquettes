import Alert from '@/components/ui/Alert/Alert';
import { categoryLabel, countriesLabel, qualitySummary, weightLabel } from '@/lib/imports';
import styles from './Imports.module.scss';

const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

/**
 * Data received from Open Pet Food Facts for a barcode (screen E9): quality indicators, then what will pre-fill the
 * product form, and the attribution required by the ODbL licence.
 *
 * @param {object} props
 * @param {object} props.imported Import read from the API (`proposal` and `opff`).
 * @param {import('react').Ref<HTMLHeadingElement>} [props.headingRef] Receives the focus once the result is shown.
 */
export default function ImportDetails({ imported, headingRef }) {
  const { proposal, opff } = imported;
  const quality = qualitySummary(opff);
  const missing = (text) => <span className={styles.muted}>{text}</span>;

  return (
    <section className={styles.card} aria-labelledby="import-result-title">
      <h2 id="import-result-title" ref={headingRef} tabIndex={-1}>
        Produit trouvé
      </h2>
      <Alert variant="warning" live={false}>
        {quality.lines.map((line) => (
          <span key={line} className={styles.lines}>
            {line}
          </span>
        ))}
      </Alert>

      <dl className={styles.details}>
        <dt>Code-barres</dt>
        <dd>{imported.barcode}</dd>
        <dt>Nom</dt>
        <dd>{proposal.name || missing('Non renseigné')}</dd>
        <dt>Marque</dt>
        <dd>
          {opff.brands || missing('Non renseignée')}
          {opff.brands &&
            (proposal.brandId
              ? missing(' · correspond à une marque existante')
              : missing(' · aucune marque correspondante dans le catalogue'))}
        </dd>
        <dt>Poids net</dt>
        <dd>{weightLabel(imported)}</dd>
        <dt>Catégorie</dt>
        <dd>{categoryLabel(opff.categories)}</dd>
        <dt>Pays de vente</dt>
        <dd>{countriesLabel(opff.countries)}</dd>
        <dt>Composition</dt>
        <dd>{proposal.labelComposition || missing('Non renseignée')}</dd>
        <dt>Constituants analytiques et additifs</dt>
        <dd>{missing('Non importés : à saisir depuis l’étiquette officielle.')}</dd>
      </dl>

      <p className={styles.attribution}>
        Données issues d’
        <a href={opff.url} target="_blank" rel="noreferrer">
          Open Pet Food Facts (fiche du produit, nouvel onglet)
        </a>
        , licence{' '}
        <a href={ODBL_URL} target="_blank" rel="noreferrer">
          ODbL (nouvel onglet)
        </a>
        .
      </p>
    </section>
  );
}
