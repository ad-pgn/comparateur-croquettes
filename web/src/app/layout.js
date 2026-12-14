import { Source_Sans_3 } from 'next/font/google';
import { AuthProvider } from '@/components/auth/AuthProvider';
import { FavoritesProvider } from '@/components/favorites/FavoritesProvider';
import '@/styles/globals.scss';

// Downloaded at build time and served by the application: browsers never contact Google servers.
const sourceSans = Source_Sans_3({
  subsets: ['latin'],
  weight: ['400', '600'],
  display: 'swap',
  variable: '--font-source-sans-3',
});

export const metadata = {
  // Absolute addresses of the canonical links and of the social networks previews.
  metadataBase: new URL(process.env.SITE_URL ?? 'http://localhost:3000'),
  title: {
    default: 'comparateur-croquettes',
    template: '%s · comparateur-croquettes',
  },
  description:
    'Comparez les croquettes pour chien : composition, constituants analytiques et prix au kilo, avec la source et la date de chaque information.',
};

/**
 * Root layout, shared by every page: document, font, session state and favourites of the member. The frame of the page comes from the
 * layout of each group of routes: `(site)` for the public site and the member area, `back-office` for the
 * administration.
 */
export default function RootLayout({ children }) {
  return (
    <html lang="fr" className={sourceSans.variable}>
      <body>
        <AuthProvider>
          <FavoritesProvider>{children}</FavoritesProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
