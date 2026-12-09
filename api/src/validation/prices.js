import { z } from 'zod';
import { positiveId, requiredUrl } from './fields.js';
import { listQuerySchema } from './list.js';

/**
 * Validation of the price records of the back office (US-19, RG-03).
 */

/** Types of price (RG-03): recommended retail price of the brand, direct sale by the brand, retailer price. */
export const PRICE_TYPES = /** @type {const} */ (['rrp', 'direct', 'retailer']);

/** Date `YYYY-MM-DD`, not in the future. */
const pastDate = z.iso
  .date('Must be a date (YYYY-MM-DD).')
  .refine((date) => date <= new Date().toISOString().slice(0, 10), 'Must not be in the future.');

/** `POST /api/admin/price-records`: a new dated price for a package size. The price per kg is never sent. */
export const priceRecordCreateSchema = z.strictObject({
  packagingId: positiveId,
  sellerId: positiveId,
  price: z
    .number('Must be a number.')
    .gt(0, 'Must be more than 0.')
    .max(99999.99, 'Must be at most 99999.99.')
    .refine((value) => Number.isInteger(Math.round(value * 100 * 1e6) / 1e6), 'Must have at most 2 decimal places.'),
  priceType: z.enum(PRICE_TYPES, `Must be one of: ${PRICE_TYPES.join(', ')}.`),
  recordedOn: pastDate,
  url: requiredUrl(),
});

/** Boolean of a query string: `true` or `false`. */
const queryBoolean = z.enum(['true', 'false'], 'Must be true or false.').transform((value) => value === 'true');

/**
 * `GET /api/admin/price-records`: the records of a product (history), or the records to update (`outdated=true`):
 * for each package size and seller, the latest record, when it is older than 90 days (RG-06).
 */
export const priceRecordListSchema = listQuerySchema({
  sortFields: ['recordedOn', 'id'],
  defaultSort: '-recordedOn',
  filters: { product: positiveId.optional(), outdated: queryBoolean.optional() },
});
