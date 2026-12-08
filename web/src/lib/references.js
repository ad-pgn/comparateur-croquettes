/**
 * Reference lists of the back office (US-18), as the interface shows them: names, columns and form fields.
 * The API checks every value again (docs/api-contract.md, section 4).
 */

/** Categories of feed additives (Regulation (EC) No 1831/2003), as stored by the API. */
export const ADDITIVE_CATEGORIES = [
  { value: 'technological', label: 'Technologique' },
  { value: 'sensory', label: 'Sensoriel' },
  { value: 'nutritional', label: 'Nutritionnel' },
  { value: 'zootechnical', label: 'Zootechnique' },
  { value: 'coccidiostats', label: 'Coccidiostatique ou histomonostatique' },
];

/**
 * @typedef {object} ReferenceField
 * @property {string} name Field of the API.
 * @property {string} label
 * @property {'text' | 'number' | 'select' | 'checkbox'} type
 * @property {string} [requiredMessage] Message when a required field is empty: the field is required.
 * @property {number} [maxLength]
 * @property {string} [help]
 * @property {boolean} [createOnly] Cannot be changed after creation (code of a constituent).
 * @property {{ value: string, label: string }[]} [options]
 */

/**
 * @typedef {object} ReferenceDefinition
 * @property {string} slug Name in the addresses, as in the API (`/api/admin/{slug}`).
 * @property {string} title e.g. « Ingrédients »
 * @property {string} singular e.g. « ingrédient »
 * @property {string} plural e.g. « ingrédients »
 * @property {string} demonstrative e.g. « Cet ingrédient », « Ce gabarit »
 * @property {string} defaultSort Sort of the API when the address gives none.
 * @property {ReferenceField[]} fields
 * @property {{ key: string, label: string, sortField?: string, value: (item: any) => string }[]} columns
 *   Columns shown besides the name and the number of products.
 */

const NAME = (maxLength) => ({
  name: 'name',
  label: 'Nom',
  type: 'text',
  requiredMessage: 'Indiquez le nom.',
  maxLength,
});

/** @type {ReferenceDefinition[]} */
export const REFERENCES = [
  {
    slug: 'ingredients',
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
 * @returns {ReferenceDefinition | undefined}
 */
export function findReference(slug) {
  return REFERENCES.find((reference) => reference.slug === slug);
}

/**
 * Number of items, in words: « 1 ingrédient », « 12 ingrédients ». In French, 0 and 1 take the singular.
 *
 * @param {ReferenceDefinition} reference
 * @param {number} count
 */
export function countLabel(reference, count) {
  return `${count} ${count > 1 ? reference.plural : reference.singular}`;
}

/** Fields of the form for a creation or an update (the code of a constituent cannot change). */
export function formFields(reference, mode) {
  return reference.fields.filter((field) => mode === 'create' || !field.createOnly);
}

/**
 * Values of the form: empty for a creation, those of the item for an update. Every value is a string, except the
 * checkboxes (booleans), as the form controls expect.
 *
 * @param {ReferenceDefinition} reference
 * @param {object | null} item
 */
export function initialValues(reference, item = null) {
  return Object.fromEntries(
    reference.fields.map((field) => {
      const value = item?.[field.name];
      if (field.type === 'checkbox') {
        return [field.name, Boolean(value)];
      }
      return [field.name, value === null || value === undefined ? '' : String(value)];
    }),
  );
}

/**
 * Checks the required fields before sending (the API checks everything again).
 *
 * @param {ReferenceDefinition} reference
 * @param {Record<string, string | boolean>} values
 * @param {'create' | 'edit'} mode
 * @returns {Record<string, string>} French message by field.
 */
export function validateReference(reference, values, mode) {
  const errors = {};
  for (const field of formFields(reference, mode)) {
    const value = typeof values[field.name] === 'string' ? values[field.name].trim() : values[field.name];
    if (field.requiredMessage && value === '') {
      errors[field.name] = field.requiredMessage;
    } else if (field.type === 'number' && value !== '' && !/^\d+$/.test(value)) {
      errors[field.name] = 'Indiquez un nombre entier.';
    }
  }
  return errors;
}

/**
 * Body of the request: trimmed text, whole numbers, booleans; an empty optional field becomes `null`.
 *
 * @param {ReferenceDefinition} reference
 * @param {Record<string, string | boolean>} values
 * @param {'create' | 'edit'} mode
 */
export function toPayload(reference, values, mode) {
  return Object.fromEntries(
    formFields(reference, mode).map((field) => {
      const value = values[field.name];
      if (field.type === 'checkbox') {
        return [field.name, Boolean(value)];
      }
      const text = String(value).trim();
      if (field.type === 'number') {
        return [field.name, Number(text)];
      }
      return [field.name, text === '' && !field.requiredMessage ? null : text];
    }),
  );
}
