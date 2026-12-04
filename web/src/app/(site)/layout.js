import SiteShell from '@/components/layout/SiteShell/SiteShell';

/**
 * Layout of the public site and of the member area. The parentheses keep `(site)` out of the addresses:
 * `src/app/(site)/connexion/page.js` answers at `/connexion`.
 */
export default function SiteLayout({ children }) {
  return <SiteShell>{children}</SiteShell>;
}
