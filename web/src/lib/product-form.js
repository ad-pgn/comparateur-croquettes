import { isValidGtin, slugify } from './catalogue-rules';

/**
 * State of the product form (US-17, screen E8) and its conversions: from the product read from the API, to the body
 * sent to the API. Only pure functions: they are unit tested. Every value typed is kept as text in the state, and
 * converted when the form is sent.
 */

let lastKey = 0;

/** Stable key of a row of a list (ingredients, additives…), for React and for the focus. */
export function rowKey() {
  lastKey += 1;
  return `row-${lastKey}`;
}

/** Today, as `YYYY-MM-DD` in the time zone of the browser. */
export function today() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

export const newIngredientRow = () => ({ key: rowKey(), ingredientId: '', percentage: '', labelWording: '' });
export const newAdditiveRow = () => ({ key: rowKey(), additiveId: '', quantity: '', unit: '' });
export const newPackagingRow = () => ({ key: rowKey(), id: undefined, netWeightG: '', ean: '' });
export const newSourceRow = () => ({
  key: rowKey(),
  sourceType: 'manufacturer_website',
  url: '',
  consultedOn: today(),
  externalId: '',
});

/** Value of a number column as text, for a form field. */
const text = (value) => (value === null || value === undefined ? '' : String(value));

/**
 * Empty form for a new product: the only species and food type of the project are chosen in advance.
 *
 * @param {object} options Choices of the form (`GET /api/admin/products/form-options`).
 */
export function emptyProductForm(options) {
  return {
    version: null,
    brandId: '',
    productLineId: '',
    speciesId: text(options.species[0]?.id),
    foodTypeId: text(options.foodTypes[0]?.id),
    name: '',
    slug: '',
    slugEdited: false,
    grainFree: false,
    verified: false,
    lifeStageIds: [],
    bodySizeIds: [],
    specificNeedIds: [],
    labelComposition: '',
    ingredients: [],
    constituents: {},
    additives: [],
    packagings: [],
    sources: [],
  };
}

/**
 * Form filled with a product read from the API. The slug of an existing product is not proposed again: changing it
 * would change the address of its public page.
 *
 * @param {object} product
 */
export function productToForm(product) {
  return {
    version: product.version,
    brandId: text(product.brand.id),
    productLineId: text(product.productLine.id),
    speciesId: text(product.speciesId),
    foodTypeId: text(product.foodTypeId),
    name: product.name,
    slug: product.slug,
    slugEdited: true,
    grainFree: product.grainFree,
    verified: product.verificationStatus === 'verified',
    lifeStageIds: product.lifeStageIds,
    bodySizeIds: product.bodySizeIds,
    specificNeedIds: product.specificNeedIds,
    labelComposition: product.labelComposition ?? '',
    ingredients: product.ingredients.map((item) => ({
      key: rowKey(),
      ingredientId: text(item.ingredientId),
      percentage: text(item.percentage).replace('.', ','),
      labelWording: item.labelWording ?? '',
    })),
    constituents: Object.fromEntries(
      product.constituents.map((item) => [item.constituentId, text(item.amount).replace('.', ',')]),
    ),
    additives: product.additives.map((item) => ({
      key: rowKey(),
      additiveId: text(item.additiveId),
      quantity: text(item.quantity).replace('.', ','),
      unit: item.unit ?? '',
    })),
    packagings: product.packagings.map((item) => ({
      key: rowKey(),
      id: item.id,
      netWeightG: text(item.netWeightG),
      ean: item.ean ?? '',
    })),
    sources: product.sources.map((item) => ({
      key: rowKey(),
      sourceType: item.sourceType,
      url: item.url ?? '',
      consultedOn: item.consultedOn,
      externalId: item.externalId ?? '',
    })),
  };
}

/**
 * Slug proposed from the brand and the name, as the API would make it (annotation 5 of E8).
 *
 * @param {object} form
 * @param {object} options
 */
export function proposedSlug(form, options) {
  const brand = options.brands.find((item) => String(item.id) === form.brandId);
  return slugify(`${brand?.name ?? ''} ${form.name}`, 220);
}

/** Product lines of the chosen brand (annotation 4 of E8). */
export function productLinesOf(form, options) {
  return options.brands.find((item) => String(item.id) === form.brandId)?.productLines ?? [];
}

/** Decimal number typed with a comma or a point (« 1,3 »), or NaN. */
export function parseDecimal(value) {
  const trimmed = String(value).trim();
  return /^\d+([.,]\d+)?$/.test(trimmed) ? Number(trimmed.replace(',', '.')) : Number.NaN;
}

/** Number of digits after the decimal separator. */
const decimals = (value) => String(value).trim().split(/[.,]/)[1]?.length ?? 0;

/** Complete `http` or `https` address. */
function isWebAddress(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

/** Constituents sent to the API: those with a value, in the order of the form. */
function filledConstituents(form, options) {
  return options.constituents.filter((item) => String(form.constituents[item.id] ?? '').trim() !== '');
}

/**
 * Checks the form before sending (the API checks everything again). The keys are the paths of the fields, as in the
 * errors of the API, except the constituents, by id (`constituents.3`).
 *
 * @param {object} form
 * @param {object} options
 * @returns {Record<string, string>} French message by field.
 */
export function validateProductForm(form, options) {
  const errors = {};
  const required = {
    brandId: 'Choisissez la marque.',
    productLineId: 'Choisissez la gamme.',
    speciesId: 'Choisissez l’espèce.',
    foodTypeId: 'Choisissez le type d’aliment.',
  };
  for (const [field, message] of Object.entries(required)) {
    if (!form[field]) {
      errors[field] = message;
    }
  }
  if (!form.name.trim()) {
    errors.name = 'Indiquez le nom du produit.';
  }
  const slug = form.slug.trim();
  if (slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) {
    errors.slug = 'Utilisez des lettres minuscules sans accents et des chiffres, séparés par des tirets.';
  }

  const seen = (rows, field, path, missing, repeated) => {
    const ids = new Set();
    rows.forEach((row, index) => {
      if (!row[field]) {
        errors[`${path}.${index}.${field}`] = missing;
      } else if (ids.has(row[field])) {
        errors[`${path}.${index}.${field}`] = repeated;
      }
      ids.add(row[field]);
    });
  };

  seen(
    form.ingredients,
    'ingredientId',
    'ingredients',
    'Choisissez l’ingrédient.',
    'Cet ingrédient figure déjà plus haut.',
  );
  form.ingredients.forEach((row, index) => {
    const value = parseDecimal(row.percentage);
    if (row.percentage.trim() && (Number.isNaN(value) || value > 100 || decimals(row.percentage) > 2)) {
      errors[`ingredients.${index}.percentage`] = 'Indiquez un pourcentage de 0 à 100, avec 2 décimales au plus.';
    }
  });

  for (const constituent of filledConstituents(form, options)) {
    const raw = form.constituents[constituent.id];
    if (Number.isNaN(parseDecimal(raw)) || decimals(raw) > 3) {
      errors[`constituents.${constituent.id}`] = 'Indiquez une valeur positive, avec 3 décimales au plus.';
    }
  }

  seen(form.additives, 'additiveId', 'additives', 'Choisissez l’additif.', 'Cet additif figure déjà plus haut.');
  form.additives.forEach((row, index) => {
    if (row.quantity.trim() && (Number.isNaN(parseDecimal(row.quantity)) || decimals(row.quantity) > 3)) {
      errors[`additives.${index}.quantity`] = 'Indiquez une quantité positive, avec 3 décimales au plus.';
    }
  });

  const barcodes = new Set();
  form.packagings.forEach((row, index) => {
    if (!/^\d+$/.test(row.netWeightG.trim()) || Number(row.netWeightG) < 1 || Number(row.netWeightG) > 100000) {
      errors[`packagings.${index}.netWeightG`] = 'Indiquez le poids net en grammes, de 1 à 100 000.';
    }
    const ean = row.ean.trim();
    if (ean && !isValidGtin(ean)) {
      errors[`packagings.${index}.ean`] = 'Code-barres non valide : vérifiez les chiffres et la clé.';
    } else if (ean && barcodes.has(ean)) {
      errors[`packagings.${index}.ean`] = 'Ce code-barres figure déjà plus haut.';
    }
    barcodes.add(ean || undefined);
  });

  form.sources.forEach((row, index) => {
    if (row.url.trim() && !isWebAddress(row.url.trim())) {
      errors[`sources.${index}.url`] = 'Indiquez une adresse web complète, par exemple https://www.exemple.fr.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(row.consultedOn) || row.consultedOn > today()) {
      errors[`sources.${index}.consultedOn`] = 'Indiquez une date de consultation qui n’est pas dans le futur.';
    }
  });

  return errors;
}

/** Text without spaces around, or null when empty. */
const optional = (value) => (String(value ?? '').trim() === '' ? null : String(value).trim());

/**
 * Body sent to the API (`POST` or `PUT`), from a form checked by {@link validateProductForm}.
 *
 * @param {object} form
 * @param {object} options
 */
export function formToPayload(form, options) {
  const payload = {
    productLineId: Number(form.productLineId),
    speciesId: Number(form.speciesId),
    foodTypeId: Number(form.foodTypeId),
    name: form.name.trim(),
    labelComposition: optional(form.labelComposition),
    grainFree: form.grainFree,
    verificationStatus: form.verified ? 'verified' : 'unverified',
    lifeStageIds: form.lifeStageIds,
    bodySizeIds: form.bodySizeIds,
    specificNeedIds: form.specificNeedIds,
    ingredients: form.ingredients.map((row) => ({
      ingredientId: Number(row.ingredientId),
      percentage: row.percentage.trim() ? parseDecimal(row.percentage) : null,
      labelWording: optional(row.labelWording),
    })),
    constituents: filledConstituents(form, options).map((item) => ({
      constituentId: item.id,
      amount: parseDecimal(form.constituents[item.id]),
    })),
    additives: form.additives.map((row) => ({
      additiveId: Number(row.additiveId),
      quantity: row.quantity.trim() ? parseDecimal(row.quantity) : null,
      unit: optional(row.unit),
    })),
    packagings: form.packagings.map((row) => ({
      ...(row.id ? { id: row.id } : {}),
      netWeightG: Number(row.netWeightG),
      ean: optional(row.ean),
    })),
    sources: form.sources.map((row) => ({
      sourceType: row.sourceType,
      url: optional(row.url),
      consultedOn: row.consultedOn,
      externalId: optional(row.externalId),
    })),
  };
  if (form.slug.trim()) {
    payload.slug = form.slug.trim();
  }
  if (form.version !== null) {
    payload.version = form.version;
  }
  return payload;
}

/** French messages for the field errors of the API (which answers in English). */
const API_MESSAGES = {
  'Already listed above.': 'Figure déjà plus haut.',
  'Unknown package size.': 'Ce format n’existe plus : rechargez la fiche.',
  'Must be a valid barcode (8, 12, 13 or 14 digits).': 'Code-barres non valide : vérifiez les chiffres et la clé.',
  'Must not be in the future.': 'La date ne peut pas être dans le futur.',
};

/**
 * Field errors of the API, with the keys and the French messages of the form. The constituents are sent without the
 * empty ones: their index in the request gives back their id.
 *
 * @param {{ field: string, message: string }[]} apiErrors
 * @param {object} form
 * @param {object} options
 * @returns {Record<string, string>}
 */
export function apiErrorsToForm(apiErrors, form, options) {
  const sent = filledConstituents(form, options);
  const errors = {};
  for (const { field, message } of apiErrors) {
    let key = field;
    const constituent = /^constituents\.(\d+)/.exec(field);
    if (constituent) {
      key = `constituents.${sent[Number(constituent[1])]?.id}`;
    }
    let french = API_MESSAGES[message];
    if (!french && message.startsWith('Unknown')) {
      french = 'Cet élément n’existe plus : rechargez le formulaire.';
    } else if (!french && message === 'Already used.') {
      french = field === 'slug' ? 'Ce slug est déjà utilisé par un autre produit.' : 'Ce code-barres est déjà utilisé.';
    }
    errors[key] ??= french ?? 'Cette valeur n’est pas valide.';
  }
  return errors;
}

/** Id of the form control of a field: `ingredients.0.percentage` → `product-ingredients-0-percentage`. */
export function fieldId(path) {
  return `product-${path.replaceAll('.', '-')}`;
}

/**
 * Name of a field in the summary of the errors: « Ingrédient 2 », « Protéines brutes »…
 *
 * @param {string} path
 * @param {object} options
 */
export function fieldLabel(path, options) {
  const labels = {
    brandId: 'Marque',
    productLineId: 'Gamme',
    speciesId: 'Espèce',
    foodTypeId: 'Type d’aliment',
    name: 'Nom du produit',
    slug: 'Slug',
  };
  if (labels[path]) {
    return labels[path];
  }
  const [list, index] = path.split('.');
  if (list === 'constituents') {
    return options.constituents.find((item) => String(item.id) === index)?.name ?? 'Constituant';
  }
  const rows = { ingredients: 'Ingrédient', additives: 'Additif', packagings: 'Format', sources: 'Source' };
  return rows[list] ? `${rows[list]} ${Number(index) + 1}` : path;
}

/** Moves a row of a list one place up (-1) or down (+1). */
export function moveRow(rows, index, direction) {
  const target = index + direction;
  if (target < 0 || target >= rows.length) {
    return rows;
  }
  const moved = [...rows];
  [moved[index], moved[target]] = [moved[target], moved[index]];
  return moved;
}
