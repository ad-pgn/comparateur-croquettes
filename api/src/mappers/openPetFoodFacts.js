import { slugify } from '../../../shared/slug.js';

/**
 * Turns a stored Open Pet Food Facts response into a product proposal for the back-office form (US-20,
 * docs/data-import.md, section 7). The function is pure: it can be run again on stored responses when the mapping
 * is improved, without calling the API.
 *
 * Only identification data and the label composition are proposed. The analytical constituents and the additives
 * are not: on the products observed, their values were wrong (read automatically from photos, or entered per 100 g of
 * human food), so they are typed from the official label.
 */

/** Categories of Open Pet Food Facts that suggest a species or a food type of the catalogue (lower case). */
const SPECIES_BY_CATEGORY = { 'en:dog-food': 'Chien', 'en:dry-dog-food': 'Chien' };
const FOOD_TYPE_BY_CATEGORY = { 'en:dry-dog-food': 'Croquettes', 'en:dry-pet-food': 'Croquettes' };

/** Lengths of the columns of the product form. */
const NAME_MAX = 200;
const COMPOSITION_MAX = 10000;
const NET_WEIGHT_MAX_G = 100000;

/**
 * @typedef {object} FormChoices Choices of the product form (`ProductRepository.formOptions`).
 * @property {Array<{id: number, name: string}>} brands
 * @property {Array<{id: number, name: string}>} species
 * @property {Array<{id: number, name: string}>} foodTypes
 */

/**
 * @param {import('../repositories/ImportRepository.js').ImportRecord} record
 * @param {FormChoices} choices
 */
export function mapImport(record, choices) {
  const product = record.payload?.product ?? {};
  const code = text(record.payload?.code) || record.barcode;
  const productUrl = `${new URL(record.requestUrl).origin}/product/${code}`;
  const categories = list(product.categories_tags).map((tag) => tag.toLowerCase());
  const states = list(product.states_tags);
  const brand = matchBrand(product.brands, choices.brands);

  return {
    proposal: {
      brandId: brand?.id ?? null,
      productLineId: null,
      speciesId: findChoice(choices.species, categories, SPECIES_BY_CATEGORY),
      foodTypeId: findChoice(choices.foodTypes, categories, FOOD_TYPE_BY_CATEGORY),
      name: (text(product.product_name_fr) || text(product.product_name)).slice(0, NAME_MAX),
      labelComposition:
        (text(product.ingredients_text_fr) || text(product.ingredients_text)).slice(0, COMPOSITION_MAX) || null,
      verificationStatus: 'unverified',
      packagings: [
        { netWeightG: toGrams(product.product_quantity, product.product_quantity_unit), ean: record.barcode },
      ],
      sources: [importSource(record)],
    },
    opff: {
      url: productUrl,
      brands: text(product.brands),
      quantity: text(product.quantity),
      categories,
      countries: list(product.countries_tags),
      // Percentage with one decimal (0.575 → 57.5).
      completeness: typeof product.completeness === 'number' ? Math.round(product.completeness * 1000) / 10 : null,
      ingredientsCompleted: states.includes('en:ingredients-completed'),
      nutritionFactsCompleted: states.includes('en:nutrition-facts-completed'),
      lastModifiedOn: Number.isFinite(product.last_modified_t) ? toDate(product.last_modified_t * 1000) : null,
    },
  };
}

/**
 * Data source added to a product created from an import (RG-08, RG-19).
 *
 * @param {import('../repositories/ImportRepository.js').ImportRecord} record
 */
export function importSource(record) {
  const code = text(record.payload?.code) || record.barcode;
  return {
    sourceType: 'open_pet_food_facts',
    url: `${new URL(record.requestUrl).origin}/product/${code}`,
    consultedOn: toDate(new Date(record.fetchedAt).getTime()),
    externalId: code,
  };
}

/**
 * Brand of the catalogue whose name gives the same slug as one of the brands of Open Pet Food Facts (a comma-separated
 * list, e.g. `Ferrero, Nutella`). A brand is never created automatically.
 */
function matchBrand(brands, choices) {
  const slugs = text(brands)
    .split(',')
    .map((name) => slugify(name))
    .filter(Boolean);
  return choices.find((choice) => slugs.includes(slugify(choice.name))) ?? null;
}

function findChoice(choices, categories, names) {
  const name = categories.map((category) => names[category]).find(Boolean);
  return choices.find((choice) => choice.name === name)?.id ?? null;
}

/** Net weight in grams, or `null` if the quantity is missing or not a weight. */
function toGrams(quantity, unit) {
  const factor = { g: 1, kg: 1000 }[text(unit).toLowerCase()];
  const value = Number(quantity);
  if (!factor || !Number.isFinite(value)) {
    return null;
  }
  const grams = Math.round(value * factor);
  return grams >= 1 && grams <= NET_WEIGHT_MAX_G ? grams : null;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function list(value) {
  return Array.isArray(value) ? value.filter((item) => typeof item === 'string') : [];
}

/** `YYYY-MM-DD` of a time in milliseconds (UTC). */
function toDate(time) {
  return new Date(time).toISOString().slice(0, 10);
}
