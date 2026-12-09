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

/**
 * A missing condition of publication (RG-10), in French, from the item sent by the API.
 *
 * @param {{ field: string }} gap e.g. `{ field: 'constituents.protein' }`
 * @param {{ constituents: { code: string, name: string }[] }} options Choices of the form.
 */
export function publicationGapLabel(gap, options) {
  const constituent = /^constituents\.(.+)$/.exec(gap.field);
  if (constituent) {
    const name = options.constituents.find((item) => item.code === constituent[1])?.name ?? constituent[1];
    return `Constituant obligatoire non renseigné : ${name}`;
  }
  const labels = {
    ingredients: 'Au moins un ingrédient dans la composition',
    sources: 'Au moins une source',
    verificationStatus: 'Données vérifiées sur la source officielle',
    priceRecords: 'Au moins un relevé de prix',
  };
  return labels[gap.field] ?? gap.field;
}

/**
 * Status changes offered for a product (US-21). « Publier » is only offered when the conditions of RG-10 are met
 * (annotation 1 of E8); the API checks them again.
 *
 * @param {'draft' | 'published' | 'archived'} status
 * @param {boolean} ready The product meets the conditions of publication.
 * @returns {{ status: string, label: string, done: string }[]}
 */
export function statusActions(status, ready) {
  const publish = { status: 'published', label: 'Publier', done: 'publié' };
  const archive = { status: 'archived', label: 'Archiver', done: 'archivé' };
  const toDraft = (label) => ({ status: 'draft', label, done: 'remis en brouillon' });
  switch (status) {
    case 'draft':
      return ready ? [publish, archive] : [archive];
    case 'published':
      return [toDraft('Dépublier'), archive];
    default:
      return [toDraft('Remettre en brouillon')];
  }
}
