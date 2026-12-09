'use client';

import { BRAND_FIELD_MESSAGES } from '@/lib/brands';
import { SELLERS } from '@/lib/references';
import ListManager from '../lists/ListManager';

/**
 * Sellers of the back office (US-19): the allowed sources of prices (RG-04), with their number of price records.
 */
export default function SellerManager() {
  return <ListManager definition={SELLERS} title="Enseignes" fieldMessages={BRAND_FIELD_MESSAGES} />;
}
