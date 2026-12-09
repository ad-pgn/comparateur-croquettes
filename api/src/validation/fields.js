import { z } from 'zod';

/**
 * Field schemas shared by the back-office forms. Maximum lengths are those of the columns
 * (database/init/01-schema.sql).
 */

/** Required text: spaces trimmed, then from 1 to `max` characters. */
export function requiredText(max) {
  return z.string().trim().min(1, 'Required.').max(max, `Must contain at most ${max} characters.`);
}

/** Optional text: an empty value is stored as `null`. */
export function optionalText(max) {
  return z
    .string()
    .trim()
    .max(max, `Must contain at most ${max} characters.`)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));
}

/** Optional web address (`http` or `https` only); an empty value is stored as `null`. */
export function optionalUrl(max = 2048) {
  return z
    .union([z.literal(''), z.url({ protocol: /^https?$/, error: 'Must be a web address (https://…).' })])
    .nullable()
    .optional()
    .refine((value) => !value || value.length <= max, `Must contain at most ${max} characters.`)
    .transform((value) => (value === '' ? null : value));
}

/** Required web address (`http` or `https` only). */
export function requiredUrl(max = 2048) {
  return z
    .url({ protocol: /^https?$/, error: 'Must be a web address (https://…).' })
    .max(max, `Must contain at most ${max} characters.`);
}

/** Search of a list: at least 2 characters. */
export const searchFilter = {
  q: z.string().trim().min(2, 'Must contain at least 2 characters.').max(100).optional(),
};

/** Positive whole number, also given as text (path or query string). */
export const positiveId = z.coerce
  .number('Must be a whole number.')
  .int('Must be a whole number.')
  .min(1, 'Must be at least 1.');

/** Path parameter `id` of an item. */
export const idParams = z.strictObject({ id: positiveId });

/**
 * Refuses an empty update: nothing to change is most likely an error of the client.
 *
 * @template {import('zod').ZodType} T
 * @param {T} schema
 */
export function atLeastOneField(schema) {
  return schema.refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field is required.',
  });
}
