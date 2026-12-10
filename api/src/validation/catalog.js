import { z } from 'zod';
import { optionalText, optionalUrl, requiredText } from './fields.js';
import { priceRecordCreateSchema } from './prices.js';
import { additiveItemSchema, constituentItemSchema, ingredientItemSchema, productCreateSchema } from './products.js';
import { ADDITIVE_CATEGORIES } from './references.js';

/**
 * Validation of the catalogue data files (`database/catalog/*.json`, issue #96), read by the import script (#97).
 *
 * A file describes one brand, its product lines and its products. A product has the fields of
 * `POST /api/admin/products` (US-17), except that the references are given by their name (or their code for the
 * constituents) instead of their id, because the ids are only known in the database. Its price records have the
 * fields of `POST /api/admin/price-records` (US-19), with the net weight of the package size and the name of the
 * seller instead of their ids.
 */

/** Names of a reference list, without repetition. */
function nameList(max) {
  return z
    .array(requiredText(max), 'Must be a list.')
    .max(20, 'Must contain at most 20 items.')
    .refine((names) => new Set(names).size === names.length, 'Must not contain the same item twice.');
}

/** Items of a list in which `key` appears once at most. */
function uniqueItems(itemSchema, key, max) {
  return z
    .array(itemSchema, 'Must be a list.')
    .max(max, `Must contain at most ${max} items.`)
    .superRefine((items, context) => {
      const seen = new Set();
      items.forEach((item, index) => {
        const value = typeof item[key] === 'string' ? item[key].toLocaleLowerCase('fr') : item[key];
        if (seen.has(value)) {
          context.addIssue({ code: 'custom', path: [index, key], message: 'Already listed above.' });
        }
        seen.add(value);
      });
    });
}

/** An ingredient of the label: its normalised name (`ingredient.name`), its percentage and its exact wording. */
const ingredient = ingredientItemSchema.omit({ ingredientId: true }).extend({ name: requiredText(150) });

/** An analytical constituent, by its code (`protein`, `fat`, `fibre`, `ash`, `moisture`, `energy`…). */
const constituent = constituentItemSchema.omit({ constituentId: true }).extend({
  code: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/, 'Must start with a lowercase letter, then lowercase letters, digits or _.'),
});

/** An additive of the label, with the fields of the additive reference list (US-18) and its declared quantity. */
const additive = additiveItemSchema.omit({ additiveId: true }).extend({
  name: requiredText(150),
  euCode: optionalText(20),
  category: z.enum(ADDITIVE_CATEGORIES, `Must be one of: ${ADDITIVE_CATEGORIES.join(', ')}.`),
  functionalGroup: optionalText(100),
});

/** A dated price of a package size (RG-03), identified by its net weight. */
const priceRecord = priceRecordCreateSchema.omit({ packagingId: true, sellerId: true }).extend({
  netWeightG: z.number('Must be a whole number of grams.').int('Must be a whole number of grams.').min(1),
  seller: requiredText(100),
});

/** The analytical constituents required for publication (RG-10). */
export const MANDATORY_CONSTITUENTS = /** @type {const} */ (['protein', 'fat', 'fibre', 'ash']);

const catalogProductSchema = productCreateSchema
  .omit({
    productLineId: true,
    speciesId: true,
    foodTypeId: true,
    lifeStageIds: true,
    bodySizeIds: true,
    specificNeedIds: true,
    ingredients: true,
    constituents: true,
    additives: true,
  })
  .extend({
    productLine: requiredText(100),
    // Required here: the import finds an existing product by its URL-friendly name (idempotent import, #97).
    slug: productCreateSchema.shape.slug.unwrap().min(1, 'Must not be empty.'),
    species: requiredText(50),
    foodType: requiredText(50),
    lifeStages: nameList(50).min(1, 'Must contain at least one item.'),
    bodySizes: nameList(50).min(1, 'Must contain at least one item.'),
    specificNeeds: nameList(100),
    ingredients: uniqueItems(ingredient, 'name', 150).min(1, 'Must contain at least one item.'),
    constituents: uniqueItems(constituent, 'code', 50),
    additives: uniqueItems(additive, 'name', 100),
    priceRecords: z.array(priceRecord, 'Must be a list.').min(1, 'Must contain at least one item (RG-03).'),
  })
  .superRefine((product, context) => {
    const declared = new Set(product.constituents.map((item) => item.code));
    for (const code of MANDATORY_CONSTITUENTS) {
      if (!declared.has(code)) {
        context.addIssue({ code: 'custom', path: ['constituents'], message: `Must declare ${code} (RG-10).` });
      }
    }
    if (product.sources.length === 0) {
      context.addIssue({ code: 'custom', path: ['sources'], message: 'Must contain at least one source (RG-08).' });
    }
    const weights = new Set();
    product.packagings.forEach((packaging, index) => {
      if (weights.has(packaging.netWeightG)) {
        context.addIssue({
          code: 'custom',
          path: ['packagings', index, 'netWeightG'],
          message: 'Already listed above.',
        });
      }
      weights.add(packaging.netWeightG);
    });
    product.priceRecords.forEach((record, index) => {
      if (!weights.has(record.netWeightG)) {
        context.addIssue({
          code: 'custom',
          path: ['priceRecords', index, 'netWeightG'],
          message: 'Must be the net weight of one of the package sizes.',
        });
      }
    });
  });

/** One file of `database/catalog/`: a brand, its product lines and its products. */
export const catalogFileSchema = z
  .strictObject({
    brand: z.strictObject({ name: requiredText(100), websiteUrl: optionalUrl() }),
    productLines: nameList(100).min(1, 'Must contain at least one item.'),
    products: z.array(catalogProductSchema, 'Must be a list.').min(1, 'Must contain at least one item.'),
  })
  .superRefine((file, context) => {
    const lines = new Set(file.productLines);
    file.products.forEach((product, index) => {
      if (!lines.has(product.productLine)) {
        context.addIssue({
          code: 'custom',
          path: ['products', index, 'productLine'],
          message: 'Must be one of the product lines of the file.',
        });
      }
    });
  });
