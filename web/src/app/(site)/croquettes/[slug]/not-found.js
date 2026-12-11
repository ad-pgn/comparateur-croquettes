import Link from 'next/link';
import Container from '@/components/layout/Container/Container';

/**
 * Unknown product, or product not published (draft or archived): the same page, so that a product being prepared
 * cannot be detected.
 */
export default function ProductNotFound() {
  return (
    <Container>
      <h1>Fiche introuvable</h1>
      <p>Cette fiche produit n’existe pas ou n’est plus publiée.</p>
      <p>
        <Link href="/">Revenir à l’accueil</Link>
      </p>
    </Container>
  );
}
