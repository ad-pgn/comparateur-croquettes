import { Suspense } from 'react';
import ProductList from '@/components/back-office/products/ProductList';

export const metadata = { title: 'Produits' };

/**
 * Products of the back office (screen E7, US-17). The list depends on the address (filters, sort, page), read in
 * the browser.
 */
export default function BackOfficeProductsPage() {
  return (
    <Suspense fallback={<p role="status">Chargement…</p>}>
      <ProductList />
    </Suspense>
  );
}
