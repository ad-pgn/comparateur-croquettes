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

/** Body of `POST /api/auth/password-reset` (US-25). */
export const passwordResetRequestSchema = z.strictObject({ email: emailSchema });

/**
 * Body of `POST /api/auth/password-reset/confirm` (US-25). The token is only checked by the service, so that
 * a malformed, unknown, expired or used token gives the same answer (`INVALID_RESET_TOKEN`).
 */
export const passwordResetConfirmSchema = z.strictObject({
  token: z.string().min(1).max(200),
  password: newPasswordSchema,
});

/** Body of `POST /api/auth/password-reset/verify` (US-25): checks a link when its page opens. */
export const passwordResetVerifySchema = z.strictObject({ token: z.string().min(1).max(200) });

/** Administrator created by `npm run admin:create` (RG-15): same rules as a registration. */
export const adminAccountSchema = z.strictObject({
  email: emailSchema,
  password: newPasswordSchema,
});
