import { parseDecimal, today } from './product-form';

/**
 * Price records of the back office (US-19), as the interface shows them. The price per kg and the « to update »
 * flag are calculated by the API (RG-05, RG-06): the interface only displays them.
 */

/** Types of price (RG-03). */
export const PRICE_TYPES = [
  { value: 'retailer', label: 'Prix revendeur' },
  { value: 'rrp', label: 'Prix conseillé de la marque' },
  { value: 'direct', label: 'Vente directe de la marque' },
];

/** @param {string} type */
export function priceTypeLabel(type) {
  return PRICE_TYPES.find((item) => item.value === type)?.label ?? type;
}

const euros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });

/** « 59,90 € » */
export function formatPrice(value) {
  return euros.format(value);
}

/** « 4,99 €/kg » */
export function formatPricePerKg(value) {
  return `${euros.format(value)}/kg`;
}

/** Net weight: « 400 g », « 1,5 kg », « 12 kg ». */
export function formatWeight(grams) {
  if (grams < 1000) {
    return `${grams} g`;
  }
  return `${new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 }).format(grams / 1000)} kg`;
}

/** Date `YYYY-MM-DD` in French: « 17/10/2026 ». */
export function formatDay(day) {
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** Empty form of a new record: the date of today, a retailer price. */
export function emptyPriceRecordForm() {
  return { packagingId: '', sellerId: '', priceType: 'retailer', price: '', recordedOn: today(), url: '' };
}

/** Complete `http` or `https` address. */
function isWebAddress(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/**
 * Checks a record before sending (the API checks everything again).
 *
 * @param {Record<string, string>} values
 * @returns {Record<string, string>} French message by field.
 */
export function validatePriceRecordForm(values) {
  const errors = {};
  if (!values.packagingId) {
    errors.packagingId = 'Choisissez le format.';
  }
  if (!values.sellerId) {
    errors.sellerId = 'Choisissez l’enseigne.';
  }
  const price = parseDecimal(values.price);
  const decimals = String(values.price).trim().split(/[.,]/)[1]?.length ?? 0;
  if (!(price > 0) || decimals > 2 || price > 99999.99) {
    errors.price = 'Indiquez le prix en euros, par exemple 59,90.';
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.recordedOn) || values.recordedOn > today()) {
    errors.recordedOn = 'Indiquez la date du relevé, qui ne peut pas être dans le futur.';
  }
  if (!isWebAddress(values.url.trim())) {
    errors.url = 'Indiquez l’adresse complète de la page du prix, par exemple https://www.exemple.fr/produit.';
  }
  return errors;
}

/** Body of `POST /api/admin/price-records`. */
export function toPriceRecordPayload(values) {
  return {
    packagingId: Number(values.packagingId),
    sellerId: Number(values.sellerId),
    priceType: values.priceType,
    price: parseDecimal(values.price),
    recordedOn: values.recordedOn,
    url: values.url.trim(),
  };
}
