import { Suspense } from 'react';
import ProductLineManager from '@/components/back-office/brands/ProductLineManager';

export const metadata = { title: 'Gammes' };

/**
 * Product lines of one brand (US-16): `/back-office/marques/3`.
 */
export default async function BrandProductLinesPage({ params }) {
  const { id } = await params;
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <ProductLineManager brandId={id} />
    </Suspense>
  );
}
