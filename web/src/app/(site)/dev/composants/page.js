import { notFound } from 'next/navigation';
import Container from '@/components/layout/Container/Container';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import DataTable from '@/components/ui/DataTable/DataTable';
import Pagination from '@/components/ui/Pagination/Pagination';
import Tag from '@/components/ui/Tag/Tag';
import { listHref } from '@/lib/list-params';
import BackOfficeDemo from './BackOfficeDemo';
import DemoForm from './DemoForm';
import { demoProductPage } from './demo-products';
import styles from './page.module.scss';

export const metadata = { title: 'Composants d’interface', robots: { index: false, follow: false } };

const PATH = '/dev/composants';

const COLUMNS = [
  {
    key: 'name',
    label: 'Produit',
    sortField: 'name',
    rowHeader: true,
    render: (product) => (
      <>
        {product.name}
        <span className={styles.secondary}>{product.brand}</span>
      </>
    ),
  },
  { key: 'status', label: 'Statut', render: (product) => <Tag>{product.status}</Tag> },
  {
    key: 'updatedAt',
    label: 'Mis à jour le',
    sortField: 'updatedAt',
    render: (product) => new Date(product.updatedAt).toLocaleDateString('fr-FR', { timeZone: 'UTC' }),
  },
];

/**
 * Development page showing the interface components (issues #81 and #95), to check them visually and with the
 * keyboard. Not available in production.
 */
export default async function ComponentsPage({ searchParams }) {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  const params = await searchParams;
  const list = demoProductPage({ sort: params.sort, page: params.page });
  const current = { sort: list.sort, page: String(list.page) };

  return (
    <Container className={styles.page}>
      <h1>Composants d’interface</h1>
      <p>Page de développement, absente en production.</p>

      <section className={styles.section} aria-labelledby="titre-boutons">
        <h2 id="titre-boutons">Boutons</h2>
        <div className={styles.row}>
          <Button>Rechercher</Button>
          <Button variant="secondary">Favori</Button>
          <Button variant="danger">Supprimer définitivement</Button>
          <Button loading loadingLabel="Envoi en cours…">
            Envoyer
          </Button>
          <Button href="/" variant="secondary">
            Lien en forme de bouton
          </Button>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="titre-alertes">
        <h2 id="titre-alertes">Alertes</h2>
        <Alert variant="error">Adresse e-mail ou mot de passe incorrect.</Alert>
        <Alert variant="warning">Ce relevé de prix date de plus de 90 jours.</Alert>
        <Alert variant="success">Votre adresse e-mail a été modifiée.</Alert>
      </section>

      <section className={styles.section} aria-labelledby="titre-formulaire">
        <h2 id="titre-formulaire">Formulaire</h2>
        <DemoForm />
      </section>

      <section className={styles.section} aria-labelledby="titre-liste">
        <h2 id="titre-liste">Liste du back-office</h2>
        <p>
          Produits fictifs. Le tri et la page sont dans l’adresse : <code>?sort=-updatedAt&amp;page=2</code>.
        </p>
        <div className={styles.row}>
          <Tag>Publié</Tag>
          <Tag>Brouillon</Tag>
          <Tag>Archivé</Tag>
        </div>
        <p className={styles.count}>{list.totalItems} produits</p>
        <DataTable
          caption="Produits fictifs"
          captionHidden
          columns={COLUMNS}
          rows={list.rows}
          sort={list.sort}
          sortHref={(sort) => listHref(PATH, current, { sort })}
          emptyMessage="Aucun produit pour le moment."
        />
        <Pagination
          page={list.page}
          totalPages={list.totalPages}
          hrefFor={(page) => listHref(PATH, current, { page })}
        />
        <DataTable caption="Liste vide" columns={COLUMNS} rows={[]} emptyMessage="Aucune enseigne pour le moment." />
      </section>

      <section className={styles.section} aria-labelledby="titre-back-office">
        <h2 id="titre-back-office">Saisie et confirmation</h2>
        <BackOfficeDemo />
      </section>
    </Container>
  );
}
