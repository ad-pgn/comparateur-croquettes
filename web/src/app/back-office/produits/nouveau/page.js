import ProductEditor from '@/components/back-office/products/ProductEditor';

export const metadata = { title: 'Nouveau produit' };

/**
 * New product (screen E8, US-17): created as a draft.
 */
export default function NewProductPage() {
  return <ProductEditor />;
}
