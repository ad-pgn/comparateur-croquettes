import { z } from 'zod';
import { isValidGtin } from '../../../shared/gtin.js';
import { optionalText, optionalUrl, positiveId, requiredText, searchFilter } from './fields.js';
import { listQuerySchema } from './list.js';

/**
 * Validation of a complete product of the back office (US-17). Only what is needed to save a draft is required
 * (product line, species, food type, name): a draft can be incomplete; the conditions of publication (RG-10) are
 * checked when the status changes (US-21).
 */

/** Verification status of the data (RG-08). */
export const VERIFICATION_STATUSES = /** @type {const} */ (['unverified', 'verified']);

/** Types of source of the product data (RG-08). */
export const SOURCE_TYPES = /** @type {const} */ (['manufacturer_website', 'label', 'open_pet_food_facts']);

/** Statuses of a product (RG-09), for the filter of the list. */
export const PRODUCT_STATUSES = /** @type {const} */ (['draft', 'published', 'archived']);

/** URL-friendly name of a product: lower-case letters and digits, separated by single hyphens. */
const slug = z
  .string()
  .trim()
  .max(220, 'Must contain at most 220 characters.')
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Must contain lowercase letters and digits separated by hyphens.');

/** Decimal number of the label, with at most `decimals` digits after the point. */
function decimal({ min = 0, max, decimals }) {
  return z
    .number('Must be a number.')
    .min(min, `Must be at least ${min}.`)
    .max(max, `Must be at most ${max}.`)
    .refine(
      (value) => Number.isInteger(Math.round(value * 10 ** decimals * 1e6) / 1e6),
      `Must have at most ${decimals} decimal places.`,
    );
}

/** Date `YYYY-MM-DD`, not in the future. */
const pastDate = z.iso
  .date('Must be a date (YYYY-MM-DD).')
  .refine((date) => date <= new Date().toISOString().slice(0, 10), 'Must not be in the future.');

/** List of ids without repetition. */
function idList() {
  return z
    .array(positiveId, 'Must be a list.')
    .max(50, 'Must contain at most 50 items.')
    .refine((ids) => new Set(ids).size === ids.length, 'Must not contain the same item twice.')
    .default([]);
}

/** List of objects in which `key` appears once at most (e.g. the same ingredient cannot be listed twice). */
function uniqueBy(itemSchema, key, max) {
  return z
    .array(itemSchema, 'Must be a list.')
    .max(max, `Must contain at most ${max} items.`)
    .superRefine((items, context) => {
      const seen = new Set();
      items.forEach((item, index) => {
        if (item[key] === undefined || item[key] === null) {
          return;
        }
        if (seen.has(item[key])) {
          context.addIssue({ code: 'custom', path: [index, key], message: 'Already listed above.' });
        }
        seen.add(item[key]);
      });
    })
    .default([]);
}

/** Ingredients in the order of the label: their rank is their position in the list. */
const ingredient = z.strictObject({
  ingredientId: positiveId,
  percentage: decimal({ max: 100, decimals: 2 }).nullable().optional(),
  labelWording: optionalText(255),
});

const constituent = z.strictObject({
  constituentId: positiveId,
  amount: decimal({ max: 9999999, decimals: 3 }),
});

const additive = z.strictObject({
  additiveId: positiveId,
  quantity: decimal({ max: 9999999, decimals: 3 }).nullable().optional(),
  unit: optionalText(20),
});

/** A package size: `id` for an existing one (kept with its price records), none for a new one. */
const packaging = z.strictObject({
  id: positiveId.optional(),
  netWeightG: z
    .number('Must be a whole number of grams.')
    .int('Must be a whole number of grams.')
    .min(1, 'Must be at least 1.')
    .max(100000, 'Must be at most 100000.'),
  ean: z
    .string()
    .trim()
    .refine((code) => code === '' || isValidGtin(code), 'Must be a valid barcode (8, 12, 13 or 14 digits).')
    .nullable()
    .optional()
    .transform((code) => (code === '' ? null : code)),
});

const source = z.strictObject({
  sourceType: z.enum(SOURCE_TYPES, `Must be one of: ${SOURCE_TYPES.join(', ')}.`),
  url: optionalUrl(),
  consultedOn: pastDate,
  externalId: optionalText(100),
});

const productFields = {
  productLineId: positiveId,
  speciesId: positiveId,
  foodTypeId: positiveId,
  name: requiredText(200),
  // Proposed by the form from the brand and the name; made by the API when it is not sent.
  slug: slug.optional(),
  labelComposition: optionalText(10000),
  grainFree: z.boolean('Must be true or false.').default(false),
  verificationStatus: z.enum(VERIFICATION_STATUSES, 'Must be verified or unverified.').default('unverified'),
  lifeStageIds: idList(),
  bodySizeIds: idList(),
  specificNeedIds: idList(),
  ingredients: uniqueBy(ingredient, 'ingredientId', 150),
  constituents: uniqueBy(constituent, 'constituentId', 50),
  additives: uniqueBy(additive, 'additiveId', 100),
  packagings: uniqueBy(packaging, 'ean', 20).refine(
    (items) =>
      new Set(items.filter((item) => item.id).map((item) => item.id)).size === items.filter((item) => item.id).length,
    'Must not contain the same package size twice.',
  ),
  sources: z.array(source, 'Must be a list.').max(10, 'Must contain at most 10 items.').default([]),
};

/** `POST /api/admin/products`: a new product, always created as a draft. */
export const productCreateSchema = z.strictObject(productFields);

/**
 * `PUT /api/admin/products/{id}`: the complete product replaces the stored one. `version` is the one read with the
 * product (RG-18): if another administrator saved in the meantime, the update is refused.
 */
export const productUpdateSchema = z.strictObject({
  ...productFields,
  version: z.number('Must be a whole number.').int('Must be a whole number.').min(0, 'Must be at least 0.'),
});

/** `GET /api/admin/products`: every product, whatever its status. */
export const productListSchema = listQuerySchema({
  sortFields: ['name', 'updatedAt', 'id'],
  defaultSort: '-updatedAt',
  filters: {
    ...searchFilter,
    status: z.enum(PRODUCT_STATUSES, `Must be one of: ${PRODUCT_STATUSES.join(', ')}.`).optional(),
    brand: positiveId.optional(),
  },
});

/** `PATCH /api/admin/products/{id}/status` (US-21). */
export const productStatusSchema = z.strictObject({
  status: z.enum(PRODUCT_STATUSES, `Must be one of: ${PRODUCT_STATUSES.join(', ')}.`),
});

/** Items of a product, also used by the catalogue data files (`database/catalog/`, issue #96). */
export { ingredient as ingredientItemSchema, constituent as constituentItemSchema, additive as additiveItemSchema };
