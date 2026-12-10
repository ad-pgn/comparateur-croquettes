import BarcodeImport from '@/components/back-office/imports/BarcodeImport';

export const metadata = { title: 'Importer par code-barres' };

/**
 * Import of a product from Open Pet Food Facts by its barcode (screen E9, US-20).
 */
export default function ImportsPage() {
  return <BarcodeImport />;
}
