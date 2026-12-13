/**
 * Values on dry matter (RG-07). Pure functions: no database; they are unit tested.
 *
 * A label gives the values « as fed », water included. Products with different moistures are compared on their dry
 * matter: value on dry matter = value as fed × 100 ÷ (100 − moisture).
 */

/**
 * Value on dry matter of an analytical constituent (RG-07).
 *
 * @param {number} amount Value as fed, e.g. 26 (% of protein).
 * @param {number | null | undefined} moisture Moisture declared on the label, in %. Without it, nothing is calculated.
 * @param {string} unit `%` (rounded to 2 decimals) or `kcal/kg` (rounded to the unit).
 * @returns {number | null} e.g. 26 % of protein at 8 % of moisture → 28.26; `null` without a usable moisture.
 */
export function dryMatterValue(amount, moisture, unit) {
  if (typeof moisture !== 'number' || moisture < 0 || moisture >= 100) {
    return null;
  }
  const value = (amount * 100) / (100 - moisture);
  return unit === '%' ? Math.round(value * 100) / 100 : Math.round(value);
}

/**
 * Values on dry matter of the constituents of a product: the moisture itself has none (it is the basis of the
 * calculation), and none can be calculated when the moisture is not declared.
 *
 * @param {{ code: string, unit: string, amount: number }[]} constituents
 * @returns {Map<string, number | null>} Value on dry matter by code.
 */
export function dryMatterValues(constituents) {
  const moisture = constituents.find((item) => item.code === 'moisture')?.amount;
  return new Map(
    constituents.map((item) => [
      item.code,
      item.code === 'moisture' ? null : dryMatterValue(item.amount, moisture, item.unit),
    ]),
  );
}
