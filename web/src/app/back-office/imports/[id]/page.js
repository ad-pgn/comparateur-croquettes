import ProductEditor from '@/components/back-office/products/ProductEditor';

export const metadata = { title: 'Créer le produit importé' };

/**
 * Product form filled with an import of Open Pet Food Facts (screen E8 from E9, US-20):
 * `/back-office/imports/6759a1b2c3d4e5f6a7b8c9d0`. The product is created as an unverified draft (RG-19).
 */
export default async function ImportedProductPage({ params }) {
  const { id } = await params;
  return <ProductEditor importId={id} />;
}
