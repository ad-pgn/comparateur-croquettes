import { isValidGtin } from './catalogue-rules';
import { toFormErrors } from './form-errors';
import { formatDay, formatWeight } from './prices';
import { emptyProductForm, proposedSlug, rowKey } from './product-form';

/**
 * Import of a product from Open Pet Food Facts in the back office (US-20, screen E9): checks of the barcode, French
 * messages of the errors of the API, display of the data received, and the product form filled with the proposal.
 * Only pure functions: they are unit tested.
 */

/** French messages of the errors of `POST /api/admin/imports` (E9, annotation 2). */
export const IMPORT_MESSAGES = {
  fields: { barcode: 'Code-barres invalide : vérifiez les chiffres et la clé de contrôle.' },
  codes: {
    BARCODE_ALREADY_USED: {
      field: 'barcode',
      message: 'Ce code-barres est déjà utilisé par le format d’un produit du catalogue.',
    },
    UNKNOWN_BARCODE: { field: 'barcode', message: 'Code-barres inconnu sur Open Pet Food Facts.' },
    NOT_PET_FOOD: { field: 'barcode', message: 'Ce produit n’est pas un aliment pour animaux.' },
    OPFF_RATE_LIMITED: {
      message: 'Trop de recherches en peu de temps sur Open Pet Food Facts. Réessayez dans une minute.',
    },
    OPFF_UNAVAILABLE: { message: 'Le service Open Pet Food Facts est indisponible. Réessayez plus tard.' },
    OPFF_TIMEOUT: { message: 'Le service Open Pet Food Facts n’a pas répondu à temps. Réessayez plus tard.' },
  },
};

/**
 * Checks the barcode typed before any request (E9, annotation 1); the API checks it again.
 *
 * @param {string} value
 * @returns {string | null} French message, or `null` when the barcode is valid.
 */
export function barcodeError(value) {
  const code = value.trim();
  if (!code) {
    return 'Indiquez le code-barres.';
  }
  return isValidGtin(code) ? null : IMPORT_MESSAGES.fields.barcode;
}

/**
 * Error of the search of a barcode, for the form of E9.
 *
 * @param {unknown} error
 * @returns {{ fields: Record<string, string>, form: string | null }}
 */
export function importErrors(error) {
  return toFormErrors(error, IMPORT_MESSAGES);
}

const percent = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 });

/**
 * Data quality indicators of Open Pet Food Facts (E9): completeness, what is filled in, last modification.
 *
 * @param {object} opff `opff` part of an import.
 * @returns {{ incomplete: boolean, lines: string[] }}
 */
export function qualitySummary(opff) {
  const missing = [];
  if (!opff.ingredientsCompleted) {
    missing.push('ingrédients');
  }
  if (!opff.nutritionFactsCompleted) {
    missing.push('valeurs nutritionnelles');
  }
  const incomplete = missing.length > 0 || opff.completeness === null || opff.completeness < 100;
  const lines = [];
  const completeness = opff.completeness === null ? 'non indiquée' : `de ${percent.format(opff.completeness)} %`;
  lines.push(`${incomplete ? 'Données incomplètes : complétude' : 'Complétude'} ${completeness}.`);
  if (missing.length > 0) {
    const list = missing.join(' et ');
    // « Ingrédients … non renseignés », « Valeurs nutritionnelles non renseignées ».
    const agreement = missing.length === 1 && missing[0] === 'valeurs nutritionnelles' ? 'es' : 's';
    lines.push(`${list[0].toUpperCase()}${list.slice(1)} non renseigné${agreement}.`);
  }
  if (opff.lastModifiedOn) {
    lines.push(`Dernière modification sur Open Pet Food Facts : ${formatDay(opff.lastModifiedOn)}.`);
  }
  return { incomplete, lines };
}

/** Categories of Open Pet Food Facts, in French, from the most precise. */
const CATEGORIES = [
  ['en:dry-dog-food', 'Croquettes pour chiens'],
  ['en:wet-dog-food', 'Pâtée pour chiens'],
  ['en:dog-food', 'Nourriture pour chiens'],
  ['en:cat-food', 'Nourriture pour chats'],
  ['en:pet-food', 'Nourriture pour animaux'],
];

/** @param {string[]} categories Tags of Open Pet Food Facts (`en:dog-food`…). */
export function categoryLabel(categories) {
  return CATEGORIES.find(([tag]) => categories.includes(tag))?.[1] ?? 'Non renseignée';
}

const COUNTRIES = {
  'en:france': 'France',
  'en:belgium': 'Belgique',
  'en:switzerland': 'Suisse',
  'en:luxembourg': 'Luxembourg',
  'en:germany': 'Allemagne',
  'en:spain': 'Espagne',
  'en:italy': 'Italie',
  'en:united-kingdom': 'Royaume-Uni',
};

/** Countries of sale, in French when known (indication for RG-01, not a proof). */
export function countriesLabel(countries) {
  if (countries.length === 0) {
    return 'Non renseignés';
  }
  return countries.map((tag) => COUNTRIES[tag] ?? tag.replace(/^[a-z]{2}:/, '')).join(', ');
}

/**
 * Net weight proposed, or why there is none.
 *
 * @param {object} imported
 */
export function weightLabel(imported) {
  const grams = imported.proposal.packagings[0]?.netWeightG;
  if (grams) {
    return formatWeight(grams);
  }
  return imported.opff.quantity ? `Non reconnu (« ${imported.opff.quantity} »)` : 'Non renseigné';
}

/**
 * Product form filled with the proposal of an import (E9, annotation 5). The data are never marked as verified
 * (RG-19); the analytical constituents and the additives are typed from the label.
 *
 * @param {object} imported Import read from the API, with its `proposal`.
 * @param {object} options Choices of the form.
 */
export function importToForm(imported, options) {
  const { proposal } = imported;
  const text = (value) => (value === null || value === undefined ? '' : String(value));
  const form = {
    ...emptyProductForm(options),
    brandId: text(proposal.brandId),
    speciesId: text(proposal.speciesId),
    foodTypeId: text(proposal.foodTypeId),
    name: proposal.name ?? '',
    labelComposition: proposal.labelComposition ?? '',
    verified: false,
    packagings: proposal.packagings.map((item) => ({
      key: rowKey(),
      id: undefined,
      netWeightG: text(item.netWeightG),
      ean: item.ean ?? '',
    })),
    sources: proposal.sources.map((item) => ({
      key: rowKey(),
      sourceType: item.sourceType,
      url: item.url ?? '',
      consultedOn: item.consultedOn,
      externalId: item.externalId ?? '',
    })),
  };
  // The slug is proposed from the brand and the name, as when they are typed (annotation 5 of E8).
  return { ...form, slug: proposedSlug(form, options) };
}

/**
 * Notes shown above the product form filled with an import: what must be checked or completed.
 *
 * @param {object} imported
 * @returns {string[]}
 */
export function importNotes(imported) {
  const { proposal, opff } = imported;
  const notes = [
    'Vérifiez chaque valeur sur l’étiquette officielle : le produit sera créé en brouillon, non vérifié (RG-19).',
    'Les constituants analytiques et les additifs ne sont pas importés : saisissez-les depuis l’étiquette.',
  ];
  if (!proposal.brandId) {
    notes.push(
      opff.brands
        ? `La marque « ${opff.brands} » n’a pas été trouvée dans le catalogue : choisissez-la, ou créez-la dans « Marques et gammes ».`
        : 'Open Pet Food Facts n’indique pas de marque : choisissez-la.',
    );
  }
  if (!proposal.foodTypeId) {
    notes.push('Le type d’aliment n’a pas été reconnu : vérifiez qu’il s’agit bien de croquettes.');
  }
  if (!proposal.packagings[0]?.netWeightG) {
    notes.push('Le poids net n’est pas connu : indiquez-le dans le format.');
  }
  return notes;
}

/**
 * Why an import can no longer be completed.
 *
 * @param {{ status: string }} imported
 * @returns {string | null} French message, or `null` for a pending import.
 */
export function closedImportMessage(imported) {
  if (imported.status === 'mapped') {
    return 'Cet import a déjà servi à créer un produit.';
  }
  if (imported.status === 'rejected') {
    return 'Cet import a été rejeté : relancez la recherche du code-barres pour l’importer à nouveau.';
  }
  return null;
}
