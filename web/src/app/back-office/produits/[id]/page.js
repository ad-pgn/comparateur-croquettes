import ProductEditor from '@/components/back-office/products/ProductEditor';

export const metadata = { title: 'Modifier un produit' };

/**
 * Update of a complete product (screen E8, US-17): `/back-office/produits/12`.
 */
export default async function EditProductPage({ params }) {
  const { id } = await params;
  return <ProductEditor productId={id} />;
}
