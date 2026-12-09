import { z } from 'zod';
import { slugify } from '../../../shared/slug.js';
import { atLeastOneField, optionalUrl, positiveId, requiredText, searchFilter } from './fields.js';
import { listQuerySchema } from './list.js';

/**
 * Validation of the brands and product lines of the back office (US-16).
 */

/** Name of a brand or a product line: its URL-friendly name (slug) is made from it, so it needs a letter or digit. */
const catalogueName = requiredText(100).refine(
  (name) => slugify(name) !== '',
  'Must contain at least one letter or digit.',
);

const brandFields = { name: catalogueName, websiteUrl: optionalUrl() };

export const brandCreateSchema = z.strictObject(brandFields);
export const brandUpdateSchema = atLeastOneField(z.strictObject(brandFields).partial());
export const brandListSchema = listQuerySchema({ sortFields: ['name', 'id'], filters: searchFilter });

/** A product line belongs to a brand, chosen at creation: only its name can change afterwards. */
export const productLineCreateSchema = z.strictObject({ name: catalogueName, brandId: positiveId });
export const productLineUpdateSchema = z.strictObject({ name: catalogueName });
export const productLineListSchema = listQuerySchema({
  sortFields: ['name', 'id'],
  filters: { ...searchFilter, brand: positiveId.optional() },
});
