/**
 * Reference lists of the back office (US-18), as the interface shows them: names, columns and form fields
 * (see `ListDefinition` in `item-form.js`). The API checks every value again (docs/api-contract.md, section 4).
 */

/** Categories of feed additives (Regulation (EC) No 1831/2003), as stored by the API. */
export const ADDITIVE_CATEGORIES = [
  { value: 'technological', label: 'Technologique' },
  { value: 'sensory', label: 'Sensoriel' },
  { value: 'nutritional', label: 'Nutritionnel' },
  { value: 'zootechnical', label: 'Zootechnique' },
  { value: 'coccidiostats', label: 'Coccidiostatique ou histomonostatique' },
];

const NAME = (maxLength) => ({
  name: 'name',
  label: 'Nom',
  type: 'text',
  requiredMessage: 'Indiquez le nom.',
  maxLength,
});

/** @type {import('./item-form').ListDefinition[]} */
export const REFERENCES = [
  {
    slug: 'ingredients',
    endpoint: '/admin/ingredients',
    indefinite: 'un ingrédient',
    title: 'Ingrédients',
    singular: 'ingrédient',
    plural: 'ingrédients',
    demonstrative: 'Cet ingrédient',
    defaultSort: 'name',
    fields: [NAME(150)],
    columns: [],
  },
  {
    slug: 'additives',
    endpoint: '/admin/additives',
    indefinite: 'un additif',
    title: 'Additifs',
    singular: 'additif',
    plural: 'additifs',
    demonstrative: 'Cet additif',
    defaultSort: 'name',
    fields: [
      NAME(150),
      {
        name: 'euCode',
        label: 'Numéro d’identification UE',
        type: 'text',
        maxLength: 20,
        help: 'Facultatif. Tel qu’il figure sur l’étiquette, par exemple E 306 ou 3a672a.',
      },
      {
        name: 'category',
        label: 'Catégorie',
        type: 'select',
        requiredMessage: 'Choisissez la catégorie.',
        options: ADDITIVE_CATEGORIES,
      },
      {
        name: 'functionalGroup',
        label: 'Groupe fonctionnel',
        type: 'text',
        maxLength: 100,
        help: 'Facultatif. Par exemple : antioxydants, vitamines.',
      },
    ],
    columns: [
      { key: 'euCode', label: 'Numéro UE', sortField: 'euCode', value: (item) => item.euCode ?? '—' },
      {
        key: 'category',
        label: 'Catégorie',
        value: (item) => ADDITIVE_CATEGORIES.find((c) => c.value === item.category)?.label ?? item.category,
      },
    ],
  },
  {
    slug: 'constituents',
    endpoint: '/admin/constituents',
    indefinite: 'un constituant',
    title: 'Constituants analytiques',
    singular: 'constituant',
    plural: 'constituants',
    demonstrative: 'Ce constituant',
    defaultSort: 'displayOrder',
    fields: [
      {
        name: 'code',
        label: 'Code technique',
        type: 'text',
        requiredMessage: 'Indiquez le code technique.',
        maxLength: 30,
        createOnly: true,
        help: 'Lettres minuscules, chiffres et _, par exemple omega_3. Il ne peut plus être modifié ensuite.',
      },
      NAME(100),
      {
        name: 'unit',
        label: 'Unité',
        type: 'text',
        requiredMessage: 'Indiquez l’unité.',
        maxLength: 20,
        help: 'Par exemple : %, mg/kg.',
      },
      {
        name: 'displayOrder',
        label: 'Ordre d’affichage',
        type: 'number',
        requiredMessage: 'Indiquez l’ordre d’affichage.',
        help: 'Position dans les fiches produits et les comparaisons, de 1 à 999.',
      },
      { name: 'isMandatory', label: 'Obligatoire sur l’étiquette', type: 'checkbox' },
    ],
    columns: [
      { key: 'code', label: 'Code', sortField: 'code', value: (item) => item.code },
      { key: 'unit', label: 'Unité', value: (item) => item.unit },
      { key: 'isMandatory', label: 'Obligatoire', value: (item) => (item.isMandatory ? 'Oui' : 'Non') },
      { key: 'displayOrder', label: 'Ordre', sortField: 'displayOrder', value: (item) => String(item.displayOrder) },
    ],
  },
  {
    slug: 'specific-needs',
    endpoint: '/admin/specific-needs',
    indefinite: 'un besoin spécifique',
    title: 'Besoins spécifiques',
    singular: 'besoin spécifique',
    plural: 'besoins spécifiques',
    demonstrative: 'Ce besoin spécifique',
    defaultSort: 'name',
    fields: [NAME(100)],
    columns: [],
  },
  {
    slug: 'life-stages',
    endpoint: '/admin/life-stages',
    indefinite: 'un stade de vie',
    title: 'Stades de vie',
    singular: 'stade de vie',
    plural: 'stades de vie',
    demonstrative: 'Ce stade de vie',
    defaultSort: 'id',
    fields: [NAME(50)],
    columns: [],
  },
  {
    slug: 'body-sizes',
    endpoint: '/admin/body-sizes',
    indefinite: 'un gabarit',
    title: 'Gabarits',
    singular: 'gabarit',
    plural: 'gabarits',
    demonstrative: 'Ce gabarit',
    defaultSort: 'id',
    fields: [NAME(50)],
    columns: [],
  },
];

/**
 * @param {string} slug
 * @returns {import('./item-form').ListDefinition | undefined}
 */
export function findReference(slug) {
  return REFERENCES.find((reference) => reference.slug === slug);
}

/**
 * Sellers: allowed sources of prices (RG-04). Managed like a reference list, but used by the price records
 * (US-19).
 *
 * @type {import('./item-form').ListDefinition}
 */
export const SELLERS = {
  slug: 'sellers',
  endpoint: '/admin/sellers',
  title: 'Enseignes',
  singular: 'enseigne',
  plural: 'enseignes',
  indefinite: 'une enseigne',
  demonstrative: 'Cette enseigne',
  feminine: true,
  defaultSort: 'name',
  fields: [
    { name: 'name', label: 'Nom', type: 'text', requiredMessage: 'Indiquez le nom.', maxLength: 100 },
    {
      name: 'websiteUrl',
      label: 'Site',
      type: 'url',
      maxLength: 2048,
      help: 'Facultatif. Adresse complète, par exemple https://www.exemple.fr.',
    },
  ],
  columns: [
    {
      key: 'websiteUrl',
      label: 'Site',
      value: (seller) => (seller.websiteUrl ? new URL(seller.websiteUrl).host : '—'),
    },
  ],
  usage: { field: 'priceRecordCount', label: 'Relevés', one: 'un relevé de prix', plural: 'relevés de prix' },
};
