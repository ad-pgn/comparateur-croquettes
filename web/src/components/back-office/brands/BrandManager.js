'use client';

import Link from 'next/link';
import { BRAND_FIELD_MESSAGES, BRANDS } from '@/lib/brands';
import ListManager from '../lists/ListManager';
import styles from '../lists/Lists.module.scss';

/** Column « Gammes »: number of product lines, and the link to manage them. */
const PRODUCT_LINES_COLUMN = {
  key: 'productLineCount',
  label: 'Gammes',
  value: (brand) => (
    <Link href={`/back-office/marques/${brand.id}`} className={styles.inlineLink}>
      {brand.productLineCount > 1 ? `${brand.productLineCount} gammes` : `${brand.productLineCount} gamme`}
      <span className="visually-hidden"> de « {brand.name} »</span>
    </Link>
  ),
};

const DEFINITION = { ...BRANDS, columns: [...BRANDS.columns, PRODUCT_LINES_COLUMN] };

/**
 * Brands of the back office (US-16): each brand leads to its product lines.
 */
export default function BrandManager() {
  return <ListManager definition={DEFINITION} title="Marques et gammes" fieldMessages={BRAND_FIELD_MESSAGES} />;
}
