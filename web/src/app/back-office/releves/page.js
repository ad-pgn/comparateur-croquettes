import { Suspense } from 'react';
import OutdatedPriceList from '@/components/back-office/prices/OutdatedPriceList';

export const metadata = { title: 'Relevés de prix' };

/**
 * Price records to update (US-19, RG-06).
 */
export default function OutdatedPricesPage() {
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <OutdatedPriceList />
    </Suspense>
  );
}
