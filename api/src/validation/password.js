import { z } from 'zod';
import { findUnmetPasswordRules, PASSWORD_MAX_LENGTH } from '../../../shared/password-policy.js';

/**
 * Zod schema of a new password (rule RG-15, shared with the web application).
 * Every unmet rule is reported, so that the user can fix the password in one go.
 * Only used for new passwords: a login checks the password against its hash, whatever the rule.
 */
export const newPasswordSchema = z.string().superRefine((password, ctx) => {
  for (const rule of findUnmetPasswordRules(password)) {
    ctx.addIssue({ code: 'custom', message: rule.message, params: { rule: rule.id } });
  }
});

/**
 * Zod schema of a password typed at login: no strength rule (an older password may not meet it),
 * only a size limit so that a huge value is never hashed.
 */
export const currentPasswordSchema = z
  .string()
  .min(1)
  .max(PASSWORD_MAX_LENGTH * 4);
