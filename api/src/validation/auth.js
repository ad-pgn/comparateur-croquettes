import { z } from 'zod';
import { currentPasswordSchema, newPasswordSchema } from './password.js';

/**
 * Email address: spaces removed and lower case, so that `Membre@Exemple.fr` and `membre@exemple.fr` are the
 * same account (the unique index of the database also ignores case).
 */
export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, 'Must contain at most 254 characters.')
  .pipe(z.email('Must be a valid email address.'));

/** Body of `POST /api/auth/register` (US-09). Unknown fields (e.g. `role`) are refused. */
export const registerSchema = z.strictObject({
  email: emailSchema,
  password: newPasswordSchema,
  privacyAccepted: z.literal(true, 'The privacy policy must be accepted.'),
});

/** Body of `POST /api/auth/login` (US-10): no strength rule on the password, only a size limit. */
export const loginSchema = z.strictObject({
  email: emailSchema,
  password: currentPasswordSchema,
});
