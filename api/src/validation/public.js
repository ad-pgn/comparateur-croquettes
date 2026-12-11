import { z } from 'zod';
import { listQuerySchema } from './list.js';

/** Longest search accepted: far above a product name with its brand. */
const SEARCH_MAX = 100;

/**
 * `GET /api/products`: search of the published products (US-01), sorting (US-04) and pagination. An empty search is
 * the same as no search: every published product.
 */
export const productSearchSchema = listQuerySchema({
  sortFields: ['name', 'pricePerKg', 'protein'],
  filters: {
    q: z.preprocess(
      (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
      z
        .string('Must be a text.')
        .trim()
        .min(2, 'Must have at least 2 characters.')
        .max(SEARCH_MAX, `Must have at most ${SEARCH_MAX} characters.`)
        .optional(),
    ),
  },
});
