/** Letters that do not decompose into a letter and an accent (NFD), written as in French. */
const LIGATURES = { œ: 'oe', æ: 'ae', ß: 'ss' };

/**
 * URL-friendly name: lower case, without accents, words separated by hyphens.
 * Example: « Croquettes Nature & Santé » → `croquettes-nature-sante`.
 *
 * @param {string} text
 * @param {number} [maxLength] Length of the column (120).
 * @returns {string} Empty when the text has no letter or digit.
 */
export function slugify(text, maxLength = 120) {
  return text
    .toLowerCase()
    .replace(/[œæß]/g, (letter) => LIGATURES[letter])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/, '');
}
