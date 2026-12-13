import { z } from 'zod';
import { listQuerySchema } from './list.js';

/** Longest search accepted: far above a product name with its brand. */
const SEARCH_MAX = 100;

/** Most ids in one filter: more than the catalogue holds for any list. */
const IDS_MAX = 50;

/** Constituents that can be filtered by a range (US-02): the four mandatory ones, and the moisture. */
export const RANGE_CONSTITUENTS = ['protein', 'fat', 'fibre', 'ash', 'moisture'];

/** A single value of the query string: a repeated parameter (`?brand=1&brand=2`) is refused, as everywhere. */
const single = (schema) => z.string('Must be given once.').pipe(schema);

/**
 * Ids separated by commas: `brand=3,7`. Each id is a positive whole number; duplicates are removed.
 */
const idList = single(
  z
    .string()
    .regex(/^\d+(,\d+)*$/, 'Must be ids separated by commas, e.g. 3,7.')
    .transform((value) => [...new Set(value.split(',').map(Number))])
    .refine((ids) => ids.every((id) => id >= 1), 'Each id must be at least 1.')
    .refine((ids) => ids.length <= IDS_MAX, `At most ${IDS_MAX} ids.`),
);

/**
 * Functional groups of additives separated by commas: `excludeFunctionalGroups=colorants,conservateurs`. The names
 * are those of the reference list of additives (texts of the back office).
 */
const textList = single(
  z
    .string()
    .trim()
    .min(1, 'Must not be empty.')
    .transform((value) => [...new Set(value.split(',').map((item) => item.trim()))])
    .refine((items) => items.every((item) => item.length >= 1 && item.length <= 100), 'Each name: 1 to 100 characters.')
    .refine((items) => items.length <= 10, 'At most 10 names.'),
);

/** Number of the query string, with a dot for the decimals (`8.5`). */
const DECIMAL = /^\d{1,4}(\.\d{1,3})?$/;

/**
 * Range of a constituent: `protein:25:30`, `fat::15` (no lower bound), `ash:5:` (no upper bound).
 */
const range = z
  .string()
  .transform((value, context) => {
    const [code, min, max, ...rest] = value.split(':');
    const valid =
      rest.length === 0 &&
      RANGE_CONSTITUENTS.includes(code) &&
      [min, max].every((bound) => bound === undefined || bound === '' || DECIMAL.test(bound)) &&
      (min || max);
    if (!valid) {
      context.addIssue({
        code: 'custom',
        message: `Must be <code>:<min>:<max>, with a code among ${RANGE_CONSTITUENTS.join(', ')} and at least one bound.`,
      });
      return z.NEVER;
    }
    const bound = (text) => (text ? Number(text) : null);
    return { code, min: bound(min), max: bound(max) };
  })
  .refine(({ min, max }) => min === null || max === null || min <= max, 'The minimum must not exceed the maximum.');

/** `range` can be repeated, once per constituent: Express gives a text for one, an array for several. */
const ranges = z
  .preprocess((value) => (typeof value === 'string' ? [value] : value), z.array(range, 'Must be a range.'))
  .refine(
    (items) => new Set(items.map((item) => item.code)).size === items.length,
    'Each constituent can be given once.',
  );

/**
 * `GET /api/products`: search of the published products (US-01), filters (US-02), exclusions (US-03), sorting
 * (US-04) and pagination. An empty search is the same as no search: every published product. Every filter given must
 * be met (AND).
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
    brand: idList.optional(),
    productLine: idList.optional(),
    lifeStage: idList.optional(),
    bodySize: idList.optional(),
    need: idList.optional(),
    grainFree: single(z.literal('true', 'Must be true.'))
      .transform(() => true)
      .optional(),
    range: ranges.optional(),
    excludeIngredients: idList.optional(),
    excludeAdditives: idList.optional(),
    excludeFunctionalGroups: textList.optional(),
    maxPricePerKg: single(
      z
        .string()
        .regex(DECIMAL, 'Must be a price per kg, e.g. 8.5.')
        .transform(Number)
        .refine((value) => value > 0, 'Must be more than 0.'),
    ).optional(),
  },
});

/** `GET /api/product-lines`: product lines of some brands only (US-02, section « Gamme »). */
export const productLineListSchema = z.strictObject({ brand: idList.optional() });

/**
 * `GET /api/ingredients` and `GET /api/additives` (US-03): a search of at least 2 characters while the visitor types,
 * or the ids of the items already excluded (to show their names). One of the two, never both.
 */
export const exclusionChoiceSchema = z
  .strictObject({
    q: single(
      z
        .string()
        .trim()
        .min(2, 'Must have at least 2 characters.')
        .max(SEARCH_MAX, `Must have at most ${SEARCH_MAX} characters.`),
    ).optional(),
    ids: idList.optional(),
  })
  .refine((query) => (query.q === undefined) !== (query.ids === undefined), {
    message: 'Give either q or ids.',
    path: ['q'],
  });

/**
 * `GET /api/products/compare` (US-07): 2 to 4 different products (RG-13), `ids=12,15,21`.
 */
export const compareQuerySchema = z.strictObject({
  ids: single(
    z
      .string()
      .regex(/^\d+(,\d+)*$/, 'Must be ids separated by commas, e.g. 12,15.')
      .transform((value) => value.split(',').map(Number))
      .refine((ids) => ids.every((id) => id >= 1), 'Each id must be at least 1.')
      .refine((ids) => new Set(ids).size === ids.length, 'The same product cannot be given twice.')
      .refine((ids) => ids.length >= 2 && ids.length <= 4, 'A comparison has 2 to 4 products (RG-13).'),
  ),
});

/** Lists without any parameter: an unknown parameter is refused (400), like everywhere in the API. */
export const noQuerySchema = z.strictObject({});
