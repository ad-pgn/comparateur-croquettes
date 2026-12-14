import { z } from 'zod';
import { positiveId, requiredText } from './fields.js';

/** `/api/me/favorites/{productId}` (US-11). */
export const favoriteParams = z.strictObject({ productId: positiveId });

/**
 * Body of `POST /api/me/comparisons` (US-12): a name and 2 to 4 different products (RG-13), in the order of the
 * comparison.
 */
export const comparisonCreateSchema = z.strictObject({
  name: requiredText(100),
  productIds: z
    .array(z.int('Must be a whole number.').min(1, 'Must be at least 1.'), 'Must be a list of product ids.')
    .min(2, 'A comparison has 2 to 4 products (RG-13).')
    .max(4, 'A comparison has 2 to 4 products (RG-13).')
    .refine((ids) => new Set(ids).size === ids.length, 'The same product cannot be given twice.'),
});
