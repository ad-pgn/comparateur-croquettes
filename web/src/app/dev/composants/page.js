import { notFound } from 'next/navigation';
import Container from '@/components/layout/Container/Container';
import Alert from '@/components/ui/Alert/Alert';
import Button from '@/components/ui/Button/Button';
import DemoForm from './DemoForm';
import styles from './page.module.scss';

export const metadata = { title: 'Composants de formulaire', robots: { index: false, follow: false } };

/**
 * Development page showing the form components (issue #81), to check them visually and with the keyboard.
 * Not available in production.
 */
export default function ComponentsPage() {
  if (process.env.NODE_ENV === 'production') {
    notFound();
  }

  return (
    <Container className={styles.page}>
      <h1>Composants de formulaire</h1>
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
    </Container>
  );
}
