import { z } from 'zod';
import { listQuerySchema } from './list.js';

/**
 * Validation of the reference lists of the back office (US-18): ingredients, additives, analytical constituents,
 * specific needs, life stages and dog sizes. Maximum lengths are those of the columns (database/init/01-schema.sql).
 */

/** Names of the references, as they appear in the addresses (`/api/admin/{reference}`). */
export const REFERENCE_NAMES = /** @type {const} */ ([
  'ingredients',
  'additives',
  'constituents',
  'specific-needs',
  'life-stages',
  'body-sizes',
]);

/** Categories of feed additives (Regulation (EC) No 1831/2003, article 6). */
export const ADDITIVE_CATEGORIES = /** @type {const} */ ([
  'technological',
  'sensory',
  'nutritional',
  'zootechnical',
  'coccidiostats',
]);

/** Required text: spaces trimmed, then from 1 to `max` characters. */
function requiredText(max) {
  return z.string().trim().min(1, 'Required.').max(max, `Must contain at most ${max} characters.`);
}

/** Optional text: an empty value is stored as `null`. */
function optionalText(max) {
  return z
    .string()
    .trim()
    .max(max, `Must contain at most ${max} characters.`)
    .nullable()
    .optional()
    .transform((value) => (value === '' ? null : value));
}

/** Search on the name (and the code, for additives and constituents). */
const searchFilter = { q: z.string().trim().min(2, 'Must contain at least 2 characters.').max(100).optional() };

/** Names only: ingredients, specific needs, life stages and sizes. */
function namedReference(max, { defaultSort = 'name' } = {}) {
  const create = z.strictObject({ name: requiredText(max) });
  return {
    createSchema: create,
    updateSchema: create,
    listSchema: listQuerySchema({ sortFields: ['name', 'id'], defaultSort, filters: searchFilter }),
  };
}

const additiveFields = {
  name: requiredText(150),
  // EU identification number, e.g. `E 306` or `3a672a`: written as on the label, so only the length is checked.
  euCode: optionalText(20),
  category: z.enum(ADDITIVE_CATEGORIES, `Must be one of: ${ADDITIVE_CATEGORIES.join(', ')}.`),
  functionalGroup: optionalText(100),
};

const constituentFields = {
  // Stable technical code, used by the business rules and in the addresses of the search filters.
  code: z
    .string()
    .trim()
    .regex(/^[a-z][a-z0-9_]*$/, 'Must start with a lowercase letter, then lowercase letters, digits or _.')
    .max(30, 'Must contain at most 30 characters.'),
  name: requiredText(100),
  unit: requiredText(20),
  isMandatory: z.boolean('Must be true or false.').default(false),
  displayOrder: z
    .number('Must be a whole number.')
    .int('Must be a whole number.')
    .min(1, 'Must be at least 1.')
    .max(999, 'Must be at most 999.'),
};

/**
 * Schemas of each reference: creation (`POST`), update (`PATCH`) and list (`GET`).
 * An update contains at least one field; the code of a constituent cannot be changed.
 */
export const REFERENCE_SCHEMAS = {
  ingredients: namedReference(150),
  'specific-needs': namedReference(100),
  // Life stages and sizes keep their natural order (Chiot, Adulte, Senior): the order of creation.
  'life-stages': namedReference(50, { defaultSort: 'id' }),
  'body-sizes': namedReference(50, { defaultSort: 'id' }),
  additives: {
    createSchema: z.strictObject(additiveFields),
    updateSchema: atLeastOneField(z.strictObject(additiveFields).partial()),
    listSchema: listQuerySchema({ sortFields: ['name', 'euCode', 'id'], filters: searchFilter }),
  },
  constituents: {
    createSchema: z.strictObject(constituentFields),
    updateSchema: atLeastOneField(
      z
        .strictObject({ ...constituentFields, isMandatory: z.boolean('Must be true or false.') })
        .omit({ code: true })
        .partial(),
    ),
    listSchema: listQuerySchema({
      sortFields: ['displayOrder', 'name', 'code', 'id'],
      defaultSort: 'displayOrder',
      filters: searchFilter,
    }),
  },
};

/** Refuses an empty update: nothing to change is most likely an error of the client. */
function atLeastOneField(schema) {
  return schema.refine((value) => Object.values(value).some((field) => field !== undefined), {
    message: 'At least one field is required.',
  });
}

/** Path parameter `id` of an item: a positive whole number. */
export const referenceIdParams = z.strictObject({
  id: z.coerce.number('Must be a whole number.').int('Must be a whole number.').min(1, 'Must be at least 1.'),
});
