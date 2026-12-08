/**
 * Barcodes of the packages (EAN-8, UPC-A, EAN-13 and GTIN-14): only digits, with a valid check digit.
 * A typing error in a barcode almost always changes the check digit, so it is caught before saving.
 */

/** Lengths of the GS1 barcodes. */
const LENGTHS = [8, 12, 13, 14];

/**
 * Tells whether a barcode has a valid GS1 check digit: from the right, the digits before the check digit are
 * multiplied alternately by 3 and 1; the check digit completes the sum to the next multiple of 10.
 * Example: `3182550846127` (the last digit, 7, is the check digit).
 *
 * @param {string} code
 * @returns {boolean}
 */
export function isValidGtin(code) {
  if (!/^\d+$/.test(code) || !LENGTHS.includes(code.length)) {
    return false;
  }
  const digits = [...code].map(Number);
  const checkDigit = digits.pop();
  const sum = digits.reverse().reduce((total, digit, index) => total + digit * (index % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === checkDigit;
}
