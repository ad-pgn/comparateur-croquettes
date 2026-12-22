import Breadcrumb from '@/components/layout/Breadcrumb/Breadcrumb';
import Container from '@/components/layout/Container/Container';
import styles from './LegalPage.module.scss';

/**
 * Frame of the legal pages (US-22): breadcrumb, title, optional date of update, then the sections as text with a
 * width that stays easy to read.
 *
 * @param {object} props
 * @param {string} props.title
 * @param {import('react').ReactNode} [props.intro]
 * @param {import('react').ReactNode} props.children Sections (`<section>` with a `h2`).
 */
export default function LegalPage({ title, intro, children }) {
  return (
    <Container className={styles.page}>
      <Breadcrumb items={[{ href: '/', label: 'Accueil' }, { label: title }]} />
      <article className={styles.article}>
        <header className={styles.header}>
          <h1>{title}</h1>
          {intro}
        </header>
        {children}
      </article>
    </Container>
  );
}
