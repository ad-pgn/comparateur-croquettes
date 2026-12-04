import { Source_Sans_3 } from 'next/font/google';
import { AuthProvider } from '@/components/auth/AuthProvider';
import Footer from '@/components/layout/Footer/Footer';
import Header from '@/components/layout/Header/Header';
import '@/styles/globals.scss';
import styles from './layout.module.scss';

// Downloaded at build time and served by the application: browsers never contact Google servers.
const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-source-sans-3',
});

export const metadata = {
  title: {
    default: 'comparateur-croquettes',
    template: '%s · comparateur-croquettes',
  },
  description:
    'Comparez les croquettes pour chien : composition, constituants analytiques et prix au kilo, avec la source et la date de chaque information.',
};

/**
 * Layout shared by every page: skip link, header, main content and footer.
 */
export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={sourceSans.variable}>
      <body>
        <AuthProvider>
          <a href="#contenu" className="skip-link">
            Aller au contenu
          </a>
          <Header />
          <main id="contenu" tabIndex={-1} className={styles.main}>
            {children}
          </main>
          <Footer />
        </AuthProvider>
      </body>
    </html>
  );
}
