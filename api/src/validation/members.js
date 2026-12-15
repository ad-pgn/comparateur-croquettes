import { z } from 'zod';
import { emailSchema } from './auth.js';
import { positiveId, requiredText } from './fields.js';
import { currentPasswordSchema, newPasswordSchema } from './password.js';
import { productSearchSchema } from './public.js';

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

/** Criteria of a saved search: those of `GET /api/products`, without the pagination (US-C1). */
export const searchCriteriaSchema = productSearchSchema.omit({ page: true, pageSize: true });

/**
 * Criteria of a saved search (US-C1), in the form of a query string of `GET /api/products`: a text for each
 * parameter, a list of texts for a repeated one (`range`). They are checked with the schema of the search itself,
 * so a saved search can always be run again. The criteria are kept as given, without the empty ones; at least one
 * must be more than a sort.
 */
const savedSearchCriteriaSchema = z
  .record(
    z.string(),
    z.union([z.string().max(1000), z.array(z.string().max(100)).max(10)], 'Must be a text or a list of texts.'),
    'Must be the criteria of a search.',
  )
  .transform((criteria, context) => {
    const result = searchCriteriaSchema.safeParse(criteria);
    if (!result.success) {
      for (const issue of result.error.issues) {
        context.addIssue(issue);
      }
      return z.NEVER;
    }
    const kept = Object.fromEntries(Object.entries(criteria).filter(([key]) => result.data[key] !== undefined));
    if (kept.q !== undefined) {
      kept.q = result.data.q;
    }
    if (!Object.keys(kept).some((key) => key !== 'sort')) {
      context.addIssue({ code: 'custom', message: 'Give a search text, a filter or an exclusion.' });
      return z.NEVER;
    }
    return kept;
  });

/** Body of `POST /api/me/searches` (US-C1): a name and the criteria of the search. */
export const savedSearchCreateSchema = z.strictObject({
  name: requiredText(100),
  criteria: savedSearchCriteriaSchema,
});

/** Body of `PUT /api/me/email` (US-23): the new address and the current password (RG-21). */
export const emailChangeSchema = z.strictObject({
  email: emailSchema,
  currentPassword: currentPasswordSchema,
});

/** Body of `PUT /api/me/password` (US-24): the current password (RG-21) and the new one (RG-15). */
export const passwordChangeSchema = z.strictObject({
  currentPassword: currentPasswordSchema,
  newPassword: newPasswordSchema,
});

/** Body of `DELETE /api/me` (US-14): the password, as the confirmation of the member (RG-17). */
export const accountDeletionSchema = z.strictObject({ currentPassword: currentPasswordSchema });
