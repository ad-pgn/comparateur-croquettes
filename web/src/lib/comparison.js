/**
 * Selection of products to compare (US-06, RG-13): what is kept in the browser and the texts of the interface.
 * Only pure functions: they are unit tested. The selection is kept by `comparison-store.js`.
 */

/** A comparison has 2 to 4 products (RG-13). */
export const MAX_SELECTION = 4;
export const MIN_COMPARISON = 2;

/**
 * Product as kept in the selection: just what the interface shows without asking the API.
 *
 * @typedef {object} SelectedProduct
 * @property {number} id
 * @property {string} slug
 * @property {string} name
 * @property {string} brand Name of the brand.
 */

/**
 * Selection read from the browser storage: anything that is not a valid product is dropped (the storage can be
 * changed by hand, or come from an older version), and so are duplicates and products beyond 4.
 *
 * @param {string | null} raw Stored text.
 * @returns {SelectedProduct[]}
 */
export function parseSelection(raw) {
  let value;
  try {
    value = JSON.parse(raw ?? '[]');
  } catch {
    return [];
  }
  if (!Array.isArray(value)) {
    return [];
  }
  const selection = [];
  for (const item of value) {
    const valid =
      item &&
      Number.isInteger(item.id) &&
      item.id > 0 &&
      [item.slug, item.name, item.brand].every((text) => typeof text === 'string' && text.length > 0) &&
      !selection.some((product) => product.id === item.id);
    if (valid && selection.length < MAX_SELECTION) {
      selection.push({ id: item.id, slug: item.slug, name: item.name, brand: item.brand });
    }
  }
  return selection;
}

/** Is the product in the selection? */
export function isSelected(selection, id) {
  return selection.some((product) => product.id === id);
}

/**
 * Adds a product at the end of the selection. Refused when 4 products are already selected (RG-13).
 *
 * @param {SelectedProduct[]} selection
 * @param {SelectedProduct} product
 * @returns {{ selection: SelectedProduct[], refused: boolean }} The same selection when already there or refused.
 */
export function addProduct(selection, product) {
  if (isSelected(selection, product.id)) {
    return { selection, refused: false };
  }
  if (selection.length >= MAX_SELECTION) {
    return { selection, refused: true };
  }
  const { id, slug, name, brand } = product;
  return { selection: [...selection, { id, slug, name, brand }], refused: false };
}

/** Selection without this product. */
export function removeProduct(selection, id) {
  return selection.filter((product) => product.id !== id);
}

/** Address of the comparator, with the products in the address (shareable link): `/comparer?produits=12,15`. */
export function compareHref(selection) {
  return selection.length === 0 ? '/comparer' : `/comparer?produits=${selection.map((item) => item.id).join(',')}`;
}

/** « 1 produit sélectionné », « 3 produits sélectionnés ». */
export function selectionLabel(count) {
  return count === 1 ? '1 produit sélectionné' : `${count} produits sélectionnés`;
}

/** Message of a refused addition (RG-13). */
export const FULL_SELECTION_MESSAGE = `Vous comparez déjà ${MAX_SELECTION} produits, le maximum. Retirez-en un pour ajouter celui-ci.`;

/**
 * Products of the comparator address (`/comparer?produits=12,15,21`): different positive ids, 4 at most; an
 * address changed by hand that is not a list of ids gives no product.
 *
 * @param {string | string[] | undefined} value Parameter `produits` of the address.
 * @returns {number[]}
 */
export function readCompareIds(value) {
  const text = Array.isArray(value) ? value[0] : value;
  if (typeof text !== 'string' || !/^\d+(,\d+)*$/.test(text)) {
    return [];
  }
  const ids = [...new Set(text.split(',').map(Number))].filter((id) => Number.isSafeInteger(id) && id > 0);
  return ids.slice(0, MAX_SELECTION);
}

/** Selection made of the products shown by the comparator (what the browser keeps). */
export function selectionOf(products) {
  return products.map((product) => ({
    id: product.id,
    slug: product.slug,
    name: product.name,
    brand: product.brand.name,
  }));
}

/** Same products in the same order? */
export function sameSelection(a, b) {
  return a.length === b.length && a.every((product, index) => product.id === b[index].id);
}

/** Longest name of a saved comparison (column `comparison.name`). */
export const COMPARISON_NAME_MAX = 100;

/**
 * Error of the name of a comparison to save (US-12), checked before sending; the API checks it again.
 *
 * @param {string} name
 * @returns {string | null}
 */
export function comparisonNameError(name) {
  const trimmed = name.trim();
  if (trimmed.length === 0) {
    return 'Indiquez un nom pour retrouver cette comparaison.';
  }
  return trimmed.length > COMPARISON_NAME_MAX ? 'Indiquez un nom de 100 caractères au plus.' : null;
}

const frenchDate = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris' });

/** Second line of a saved comparison (US-13): « Enregistrée le 14/12/2026 · 3 produits ». */
export function savedComparisonMeta({ createdAt, products }) {
  return `Enregistrée le ${frenchDate.format(new Date(createdAt))} · ${products.length} produits`;
}

/**
 * Address of a saved comparison in the comparator, with all its products: a product withdrawn since then is
 * reported there, and removed from the selection (RG-11).
 */
export function savedComparisonHref({ products }) {
  return compareHref(products);
}
