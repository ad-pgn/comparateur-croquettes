import ComparisonBar from '@/components/comparison/ComparisonBar';
import Footer from '../Footer/Footer';
import Header from '../Header/Header';
import styles from './SiteShell.module.scss';

/**
 * Frame of the public site and of the member area: skip link, header, main content, comparison bar (US-06) and
 * footer.
 * The back office has its own frame, with a side navigation instead (screen E7).
 *
 * @param {object} props
 * @param {import('react').ReactNode} props.children
 */
export default function SiteShell({ children }) {
  return (
    <>
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <Header />
      <main id="contenu" tabIndex={-1} className={styles.main}>
        {children}
      </main>
      <ComparisonBar />
      <Footer />
    </>
  );
}
