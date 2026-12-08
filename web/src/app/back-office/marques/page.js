import { Suspense } from 'react';
import BrandManager from '@/components/back-office/brands/BrandManager';

export const metadata = { title: 'Marques et gammes' };

/**
 * Brands of the back office (US-16). The list depends on the address (`?q=`, `?sort=`, `?page=`), read in the
 * browser.
 */
export default function BrandsPage() {
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <BrandManager />
    </Suspense>
  );
}
