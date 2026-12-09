/**
 * Helpers shared by the lists of the back office (reference lists, brands, product lines): values of the form,
 * checks before sending, body of the request and messages. The API checks every value again.
 */

/**
 * @typedef {object} ListField
 * @property {string} name Field of the API.
 * @property {string} label
 * @property {'text' | 'number' | 'url' | 'select' | 'checkbox'} type
 * @property {string} [requiredMessage] Message when a required field is empty: the field is required.
 * @property {number} [maxLength]
 * @property {string} [help]
 * @property {boolean} [createOnly] Cannot be changed after creation (code of a constituent).
 * @property {{ value: string, label: string }[]} [options]
 */

/**
 * @typedef {object} ListDefinition A list of the back office: what the interface shows and sends.
 * @property {string} slug e.g. `ingredients`
 * @property {string} endpoint Path of the API under `/api`, e.g. `/admin/ingredients`.
 * @property {string} title e.g. « Ingrédients »
 * @property {string} singular e.g. « ingrédient »
 * @property {string} plural e.g. « ingrédients »
 * @property {string} indefinite e.g. « un ingrédient », « une marque »
 * @property {string} demonstrative e.g. « Cet ingrédient », « Cette marque »
 * @property {boolean} [feminine] For the agreement of the messages (« Marque ajoutée. »).
 * @property {string} [deletionText] Consequence of a deletion, shown in the confirmation window.
 * @property {string} defaultSort Sort of the API when the address gives none.
 * @property {ListField[]} fields
 * @property {ListColumn[]} columns Columns shown besides the name and the number of products.
 * @property {ListUsage} [usage] What uses the items; the products by default.
 */

/**
 * @typedef {object} ListUsage What uses the items of a list, e.g. the price records for the sellers.
 * @property {string} field Number returned by the API, e.g. `priceRecordCount`.
 * @property {string} label Header of its column, e.g. « Relevés ».
 * @property {string} one e.g. « un relevé de prix »
 * @property {string} plural e.g. « relevés de prix »
 */

/**
 * @typedef {object} ListColumn
 * @property {string} key
 * @property {string} label
 * @property {string} [sortField]
 * @property {(item: any) => import('react').ReactNode} value
 */

/**
 * Number of items, in words: « 1 ingrédient », « 12 ingrédients ». In French, 0 and 1 take the singular.
 *
 * @param {ListDefinition} definition
 * @param {number} count
 */
export function countLabel(definition, count) {
  return `${count} ${count > 1 ? definition.plural : definition.singular}`;
}

/** Fields of the form for a creation or an update (the code of a constituent cannot change). */
export function formFields(definition, mode) {
  return definition.fields.filter((field) => mode === 'create' || !field.createOnly);
}

/**
 * Values of the form: empty for a creation, those of the item for an update. Every value is a string, except the
 * checkboxes (booleans), as the form controls expect.
 *
 * @param {ListDefinition} definition
 * @param {object | null} item
 */
export function initialValues(definition, item = null) {
  return Object.fromEntries(
    definition.fields.map((field) => {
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
 * @param {ListDefinition} definition
 * @param {Record<string, string | boolean>} values
 * @param {'create' | 'edit'} mode
 * @returns {Record<string, string>} French message by field.
 */
export function validateItem(definition, values, mode) {
  const errors = {};
  for (const field of formFields(definition, mode)) {
    const value = typeof values[field.name] === 'string' ? values[field.name].trim() : values[field.name];
    if (field.requiredMessage && value === '') {
      errors[field.name] = field.requiredMessage;
    } else if (field.type === 'number' && value !== '' && !/^\d+$/.test(value)) {
      errors[field.name] = 'Indiquez un nombre entier.';
    } else if (field.type === 'url' && value !== '' && !isWebAddress(value)) {
      errors[field.name] = 'Indiquez une adresse web complète, par exemple https://www.exemple.fr.';
    }
  }
  return errors;
}

/**
 * Body of the request: trimmed text, whole numbers, booleans; an empty optional field becomes `null`.
 *
 * @param {ListDefinition} definition
 * @param {Record<string, string | boolean>} values
 * @param {'create' | 'edit'} mode
 */
export function toPayload(definition, values, mode) {
  return Object.fromEntries(
    formFields(definition, mode).map((field) => {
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

/** True for a complete `http` or `https` address. */
function isWebAddress(text) {
  try {
    return ['http:', 'https:'].includes(new URL(text).protocol);
  } catch {
    return false;
  }
}

/**
 * Messages of a list, with the agreement of its items: « Marque « X » ajoutée. », « Aucun ingrédient… ».
 *
 * @param {ListDefinition} definition
 */
export function listMessages(definition) {
  const e = definition.feminine ? 'e' : '';
  const label = definition.singular.charAt(0).toUpperCase() + definition.singular.slice(1);
  return {
    add: `Ajouter ${definition.indefinite}`,
    search: `Rechercher ${definition.indefinite}`,
    empty: `${definition.feminine ? 'Aucune' : 'Aucun'} ${definition.singular} pour le moment.`,
    added: (name) => `${label} « ${name} » ajouté${e}.`,
    updated: (name) => `${label} « ${name} » modifié${e}.`,
    deleted: (name) => `${label} « ${name} » supprimé${e}.`,
    deletion: definition.deletionText ?? `${definition.demonstrative} sera supprimé${e} définitivement.`,
    inUse: (products) =>
      `${definition.demonstrative} est utilisé${e} par ${products} : ${definition.feminine ? 'elle' : 'il'} ne peut pas être supprimé${e}.`,
  };
}

/** What uses the items of a list: the products, unless the list says otherwise. */
export function usageOf(definition) {
  return definition.usage ?? { field: 'productCount', label: 'Produits', one: 'un produit', plural: 'produits' };
}
