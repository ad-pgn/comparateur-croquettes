import { Check, TriangleAlert } from 'lucide-react';
import CompareButton from '@/components/comparison/CompareButton';
import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import Tag from '@/components/ui/Tag/Tag';
import { formatPrice, formatPricePerKg } from '@/lib/prices';
import {
  additiveGroups,
  compositionText,
  constituentRows,
  openPetFoodFactsSource,
  packagingsWithoutPrice,
  priceRows,
  sourceText,
} from '@/lib/product-page';
import PriceHistory from './PriceHistory/PriceHistory';
import styles from './ProductSheet.module.scss';

const ODBL_URL = 'https://opendatacommons.org/licenses/odbl/1-0/';

/**
 * Product page of the public site (screen E3, US-05): identification and targets, current prices and their history
 * (US-C3), analytical constituents, composition, additives and sources. Server component: the whole page is in the HTML sent, for
 * search engines and without JavaScript.
 *
 * Wide screen: the constituents come before the composition in the code, so the reading order stays the one of the
 * narrow screen (E3, annotation 6).
 *
 * @param {object} props
 * @param {object} props.product Published product read from the API.
 */
export default function ProductSheet({ product }) {
  const tags = [
    ...product.lifeStages,
    ...product.bodySizes,
    ...product.specificNeeds,
    ...(product.grainFree ? ['Sans céréales'] : []),
  ];
  const prices = priceRows(product.packagings);
  const withoutPrice = packagingsWithoutPrice(product.packagings);
  const composition = compositionText(product);
  const additives = additiveGroups(product.additives);
  const opff = openPetFoodFactsSource(product.sources);

  return (
    <Container className={styles.page}>
      <Breadcrumb
        items={[
          { href: '/', label: 'Accueil' },
          { href: '/croquettes', label: product.foodType },
          { label: product.brand.name },
          { label: product.name },
        ]}
      />

      <header className={styles.header}>
        <h1>{product.name}</h1>
        <p className={styles.subtitle}>
          {product.brand.name} · {product.productLine.name}
        </p>
        {tags.length > 0 && (
          <ul className={styles.tags} aria-label="Pour quels chiens">
            {tags.map((tag) => (
              <li key={tag}>
                <Tag>{tag}</Tag>
              </li>
            ))}
          </ul>
        )}
        <div className={styles.actions}>
          <CompareButton
            product={{ id: product.id, slug: product.slug, name: product.name, brand: product.brand.name }}
            className={styles.action}
          />
        </div>
      </header>

      <section className={styles.section} aria-labelledby="section-prix">
        <h2 id="section-prix">Prix</h2>
        {prices.length === 0 ? (
          <p>Aucun prix relevé pour le moment.</p>
        ) : (
          <>
            {/* Narrow screen: one card per price (E3 mobile); wide screen: the table (E3 desktop). */}
            <ul className={styles.priceCards} aria-label="Prix relevés, par format et par enseigne">
              {prices.map((row) => (
                <li key={row.key} className={styles.priceCard}>
                  <p className={styles.cardTitle}>{row.packaging}</p>
                  <p>
                    {formatPricePerKg(row.pricePerKg)} · {formatPrice(row.price)}
                  </p>
                  <p className={styles.note}>
                    <a href={row.url} rel="nofollow noreferrer">
                      {row.seller.name}
                    </a>
                    {row.priceTypeNote && ` (${row.priceTypeNote.toLowerCase()})`} · relevé le {row.recordedOnLabel}
                  </p>
                  {row.isOutdated && (
                    <p className={styles.outdated}>
                      <TriangleAlert aria-hidden="true" className={styles.icon} />À actualiser
                    </p>
                  )}
                </li>
              ))}
            </ul>
            <div className={styles.frame} role="region" aria-labelledby="caption-prix" tabIndex={0}>
              <table className={styles.table}>
                <caption id="caption-prix" className="visually-hidden">
                  Prix relevés, par format et par enseigne
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Format</th>
                    <th scope="col">Prix</th>
                    <th scope="col">Prix au kilo</th>
                    <th scope="col">Source</th>
                    <th scope="col">Relevé le</th>
                  </tr>
                </thead>
                <tbody>
                  {prices.map((row) => (
                    <tr key={row.key}>
                      <th scope="row">{row.packaging}</th>
                      <td>{formatPrice(row.price)}</td>
                      <td>{formatPricePerKg(row.pricePerKg)}</td>
                      <td>
                        <a href={row.url} rel="nofollow noreferrer">
                          {row.seller.name}
                        </a>
                        {row.priceTypeNote && <span className={styles.note}>{row.priceTypeNote}</span>}
                      </td>
                      <td>
                        {row.recordedOnLabel}
                        {row.isOutdated && (
                          <span className={styles.outdated}>
                            {' · '}
                            <TriangleAlert aria-hidden="true" className={styles.icon} />À actualiser
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        <p className={styles.note}>
          Prix au kilo calculé à partir du prix relevé et du poids net du sac. Un prix relevé il y a plus de 90 jours
          est signalé « à actualiser ».
        </p>
        {withoutPrice.length > 0 && (
          <p className={styles.note}>Aussi vendu en {withoutPrice.join(', ').toLowerCase()}, sans prix relevé.</p>
        )}
      </section>

      <PriceHistory packagings={product.packagings} />

      <div className={styles.columns}>
        <section className={styles.section} aria-labelledby="section-constituants">
          <h2 id="section-constituants">Constituants analytiques</h2>
          <table className={`${styles.table} ${styles.constituents}`}>
            <caption className="visually-hidden">Constituants analytiques déclarés sur l’étiquette</caption>
            <thead>
              <tr>
                <th scope="col">Constituant</th>
                <th scope="col">Valeur</th>
              </tr>
            </thead>
            <tbody>
              {constituentRows(product.constituents).map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.name}</th>
                  <td className={row.declared ? undefined : styles.muted}>{row.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className={styles.stack}>
          <section className={styles.section} aria-labelledby="section-composition">
            <h2 id="section-composition">Composition</h2>
            <p className={composition ? undefined : styles.muted}>{composition || 'Non renseignée'}</p>
          </section>

          <section className={styles.section} aria-labelledby="section-additifs">
            <h2 id="section-additifs">Additifs</h2>
            {additives.length === 0 ? (
              <p className={styles.muted}>Aucun additif déclaré.</p>
            ) : (
              additives.map((group) => (
                <div key={group.category} className={styles.group}>
                  <h3>{group.label}</h3>
                  <p>{group.items.join(', ')}</p>
                </div>
              ))
            )}
          </section>
        </div>
      </div>

      <section className={styles.section} aria-labelledby="section-sources">
        <h2 id="section-sources">Sources</h2>
        <ul className={styles.sources}>
          {product.sources.map((source) => (
            <li key={`${source.sourceType}-${source.url}-${source.consultedOn}`}>
              {source.url ? (
                <a href={source.url} rel="nofollow noreferrer">
                  {sourceText(source)}
                </a>
              ) : (
                sourceText(source)
              )}
            </li>
          ))}
        </ul>
        {product.verificationStatus === 'verified' ? (
          <p className={styles.verified}>
            <Check aria-hidden="true" className={styles.icon} />
            Données vérifiées sur la source officielle
          </p>
        ) : (
          <p className={styles.muted}>Données non vérifiées sur la source officielle</p>
        )}
        {opff && (
          <p className={styles.note}>
            Données en partie issues d’
            <a href={opff.url ?? 'https://world.openpetfoodfacts.org'} rel="noreferrer">
              Open Pet Food Facts
            </a>
            {opff.externalId ? ` (code-barres ${opff.externalId})` : ''}, base de données collaborative sous licence{' '}
            <a href={ODBL_URL} rel="noreferrer">
              ODbL
            </a>
            .
          </p>
        )}
      </section>
    </Container>
  );
}
