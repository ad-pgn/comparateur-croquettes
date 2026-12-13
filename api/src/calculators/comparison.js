/**
 * Marks of a comparison (US-07, RG-12): the highest and the lowest value of a row, without any judgement on which
 * one is better. Products without a value are left out of the row.
 *
 * @param {(number | null | undefined)[]} values One value per product, in the order of the comparison.
 * @returns {('highest' | 'lowest' | null)[]} One mark per product; none when fewer than 2 values are known, or when
 *   they are all equal. Equal extreme values get the same mark.
 */
export function extremes(values) {
  const known = values.filter((value) => typeof value === 'number');
  const max = Math.max(...known);
  const min = Math.min(...known);
  if (known.length < 2 || max === min) {
    return values.map(() => null);
  }
  return values.map((value) => {
    if (typeof value !== 'number') {
      return null;
    }
    if (value === max) {
      return 'highest';
    }
    return value === min ? 'lowest' : null;
  });
}
