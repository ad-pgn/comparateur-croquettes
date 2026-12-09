/**
 * Rules shared with the API (`shared/`): the product form proposes the same slug as the API would make, and checks
 * barcodes with the same check digit.
 */
export { isValidGtin } from '../../../shared/gtin.js';
export { slugify } from '../../../shared/slug.js';
