import { formatPricePerKg } from './prices';

/**
 * Favourites of a member (US-11): texts and addresses. Only pure functions: they are unit tested. The API decides
 * everything (only once per product, RG-16; withdrawn product, RG-11).
 */

/** Parameter of the login address that adds a product to the favourites after the login. */
export const FAVORITE_PARAM = 'favori';

/**
 * Login address for a visitor who clicks « Favori »: after the login, the visitor comes back to the page and the
 * product is added (US-11).
 *
 * @param {string} loginAddress Login address with the page to come back to (`loginPath`).
 * @param {number} productId
 */
export function favoriteLoginPath(loginAddress, productId) {
  return `${loginAddress}${loginAddress.includes('?') ? '&' : '?'}${FAVORITE_PARAM}=${productId}`;
}

/**
 * Product to add after the login, read from the login address: a positive whole number, otherwise nothing.
 *
 * @param {string | null} value
 * @returns {number | null}
 */
export function readFavoriteParam(value) {
  return typeof value === 'string' && /^[1-9]\d{0,9}$/.test(value) ? Number(value) : null;
}

/** Second line of a favourite: « Marque A · Essentielle · 4,60 €/kg ». */
export function favoriteMeta(item) {
  const price = item.withdrawn
    ? null
    : item.bestPrice
      ? formatPricePerKg(item.bestPrice.pricePerKg)
      : 'Aucun prix relevé';
  return [item.brand.name, item.productLine.name, price].filter(Boolean).join(' · ');
}
