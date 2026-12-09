import { Suspense } from 'react';
import SellerManager from '@/components/back-office/sellers/SellerManager';

export const metadata = { title: 'Enseignes' };

/**
 * Sellers of the back office (US-19). The list depends on the address, read in the browser.
 */
export default function SellersPage() {
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <SellerManager />
    </Suspense>
  );
}
