import Link from 'next/link';
import Container from '../Container/Container';
import styles from './Footer.module.scss';

const links = [
  { href: '/mentions-legales', label: 'Mentions légales' },
  { href: '/confidentialite', label: 'Confidentialité' },
  { href: '/sources-des-donnees', label: 'Sources des données' },
];

/**
 * Footer shared by the public pages (component `Footer` of docs/visual-identity.md):
 * legal links (US-22) and the veterinary disclaimer.
 */
export default function Footer() {
  return (
    <footer className={styles.footer}>
      <Container className={styles.inner}>
        <nav aria-label="Informations légales">
          <ul className={styles.links}>
            {links.map((link) => (
              <li key={link.href}>
                <Link href={link.href}>{link.label}</Link>
              </li>
            ))}
          </ul>
        </nav>
        <p className={styles.disclaimer}>Informations indicatives, qui ne remplacent pas l’avis d’un vétérinaire.</p>
      </Container>
    </footer>
  );
}
