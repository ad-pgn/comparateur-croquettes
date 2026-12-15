import { z } from 'zod';
import { emailSchema } from './auth.js';
import { positiveId, requiredText } from './fields.js';
import { currentPasswordSchema, newPasswordSchema } from './password.js';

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
