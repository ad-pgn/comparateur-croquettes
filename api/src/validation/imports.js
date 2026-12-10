import { z } from 'zod';
import { isValidGtin } from '../../../shared/gtin.js';
import { productCreateSchema } from './products.js';

/** Id of an import: the 24 hexadecimal characters of a MongoDB ObjectId. */
const importId = z.string('Must be an import id.').regex(/^[0-9a-f]{24}$/, 'Must be an import id.');

/** `POST /api/admin/imports`: the barcode is checked before any call to Open Pet Food Facts. */
export const importCreateSchema = z.strictObject({
  barcode: z
    .string('Required.')
    .trim()
    .min(1, 'Required.')
    .refine(isValidGtin, 'Must be a valid barcode (8, 12, 13 or 14 digits).'),
});

/** `/api/admin/imports/{id}`. */
export const importIdParams = z.strictObject({ id: importId });

/** `PATCH /api/admin/imports/{id}`: the administrator discards a pending import (the only change allowed). */
export const importUpdateSchema = z.strictObject({
  status: z.literal('rejected', 'Must be rejected.'),
});

/**
 * `POST /api/admin/products`: a product typed in the form, or completed from an import (`importId`, US-20).
 * The catalogue data files keep the product schema without `importId`.
 */
export const productCreateRequestSchema = productCreateSchema.extend({ importId: importId.optional() });
