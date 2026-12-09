/**
 * Labels of the products of the back office (US-17), as the interface shows them.
 */

/** Statuses of a product (RG-09). */
export const PRODUCT_STATUSES = [
  { value: 'draft', label: 'Brouillon' },
  { value: 'published', label: 'Publié' },
  { value: 'archived', label: 'Archivé' },
];

/** Types of source of the product data (RG-08). */
export const SOURCE_TYPES = [
  { value: 'manufacturer_website', label: 'Site du fabricant' },
  { value: 'label', label: 'Étiquette' },
  { value: 'open_pet_food_facts', label: 'Open Pet Food Facts' },
];

/** @param {string} status */
export function statusLabel(status) {
  return PRODUCT_STATUSES.find((item) => item.value === status)?.label ?? status;
}

/** @param {string} verificationStatus */
export function verificationLabel(verificationStatus) {
  return verificationStatus === 'verified' ? 'Vérifié' : 'Non vérifié';
}

/**
 * Date and time of the last update, in French: « 08/12/2026 ».
 *
 * @param {string} iso
 */
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR', { timeZone: 'Europe/Paris' });
}
