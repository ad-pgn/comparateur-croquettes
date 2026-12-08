/**
 * Brands and product lines of the back office (US-16), as the interface shows them (see `ListDefinition` in
 * `item-form.js`). Columns that hold links are added by the pages.
 */

/** Host of a web address, to show it briefly: `https://www.exemple.fr/chien` → `www.exemple.fr`. */
export function websiteHost(url) {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** @type {import('./item-form').ListDefinition} */
export const BRANDS = {
  slug: 'brands',
  endpoint: '/admin/brands',
  title: 'Marques',
  singular: 'marque',
  plural: 'marques',
  indefinite: 'une marque',
  demonstrative: 'Cette marque',
  feminine: true,
  deletionText: 'La marque et ses gammes sans produit seront supprimées définitivement.',
  defaultSort: 'name',
  fields: [
    { name: 'name', label: 'Nom', type: 'text', requiredMessage: 'Indiquez le nom.', maxLength: 100 },
    {
      name: 'websiteUrl',
      label: 'Site officiel',
      type: 'url',
      maxLength: 2048,
      help: 'Facultatif. Adresse complète, par exemple https://www.exemple.fr.',
    },
  ],
  columns: [
    {
      key: 'websiteUrl',
      label: 'Site officiel',
      value: (brand) => (brand.websiteUrl ? websiteHost(brand.websiteUrl) : '—'),
    },
  ],
};

/** @type {import('./item-form').ListDefinition} */
export const PRODUCT_LINES = {
  slug: 'product-lines',
  endpoint: '/admin/product-lines',
  title: 'Gammes',
  singular: 'gamme',
  plural: 'gammes',
  indefinite: 'une gamme',
  demonstrative: 'Cette gamme',
  feminine: true,
  defaultSort: 'name',
  fields: [{ name: 'name', label: 'Nom', type: 'text', requiredMessage: 'Indiquez le nom.', maxLength: 100 }],
  columns: [],
};

/** French messages for the fields refused by the API. */
export const BRAND_FIELD_MESSAGES = {
  name: 'Le nom doit contenir au moins une lettre ou un chiffre.',
  websiteUrl: 'Indiquez une adresse web complète, par exemple https://www.exemple.fr.',
};
