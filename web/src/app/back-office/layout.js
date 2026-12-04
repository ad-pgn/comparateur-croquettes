import AccessDenied from '@/components/back-office/AccessDenied/AccessDenied';
import AdminGate from '@/components/back-office/AdminGate/AdminGate';
import BackOfficeShell from '@/components/back-office/BackOfficeShell/BackOfficeShell';
import SiteShell from '@/components/layout/SiteShell/SiteShell';

// Private pages: not indexed by search engines (docs/architecture.md, section 3).
export const metadata = {
  title: { template: '%s · Back-office', default: 'Back-office' },
  robots: { index: false, follow: false },
};

/**
 * Layout of the back office (US-15): administrators see the back office; a member sees a refusal page, inside the
 * frame of the public site; a visitor without session is sent to the login page.
 */
export default function BackOfficeLayout({ children }) {
  return (
    <AdminGate
      refusal={
        <SiteShell>
          <AccessDenied />
        </SiteShell>
      }
    >
      <BackOfficeShell>{children}</BackOfficeShell>
    </AdminGate>
  );
}
