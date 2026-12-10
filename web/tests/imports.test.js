import { describe, expect, it } from 'vitest';
import { ApiError } from '../src/lib/api-client.js';
import { NETWORK_ERROR_MESSAGE } from '../src/lib/form-errors.js';
import {
  barcodeError,
  categoryLabel,
  closedImportMessage,
  countriesLabel,
  importErrors,
  importNotes,
  importToForm,
  qualitySummary,
  weightLabel,
} from '../src/lib/imports.js';
import { formToPayload, validateProductForm } from '../src/lib/product-form.js';

const options = {
  brands: [{ id: 7, name: 'Ultima', productLines: [{ id: 12, name: 'Spécial' }] }],
  species: [{ id: 1, name: 'Chien' }],
  foodTypes: [{ id: 1, name: 'Croquettes' }],
  constituents: [{ id: 1, code: 'protein', name: 'Protéines brutes', unit: '%' }],
};

/** Import as `GET /api/admin/imports/{id}` returns it (Ultima, recorded response of the API tests). */
function ultima(overrides = {}) {
  return {
    id: '6759a1b2c3d4e5f6a7b8c9d0',
    barcode: '3700260215691',
    status: 'pending',
    productId: null,
    proposal: {
      brandId: 7,
      productLineId: null,
      speciesId: 1,
      foodTypeId: 1,
      name: 'Aliment pour chien Ultima Spécial Mini Senior (1-10kg)',
      labelComposition: 'blé complet (8%), farine de maïs',
      verificationStatus: 'unverified',
      packagings: [{ netWeightG: null, ean: '3700260215691' }],
      sources: [
        {
          sourceType: 'open_pet_food_facts',
          url: 'https://world.openpetfoodfacts.org/product/3700260215691',
          consultedOn: '2026-12-10',
          externalId: '3700260215691',
        },
      ],
    },
    opff: {
      url: 'https://world.openpetfoodfacts.org/product/3700260215691',
      brands: 'última',
      quantity: '',
      categories: ['en:dog-and-cat-food', 'en:dog-food', 'en:dry-pet-food', 'en:dry-dog-food', 'en:pet-food'],
      countries: ['en:france'],
      completeness: 57.5,
      ingredientsCompleted: true,
      nutritionFactsCompleted: true,
      lastModifiedOn: '2026-09-09',
    },
    ...overrides,
  };
}

/** Royal Canin of the wireframe E9: no ingredients, no nutrition facts, 17 kg, brand not in the catalogue. */
function royalCanin() {
  const base = ultima();
  return {
    ...base,
    barcode: '3182550846127',
    proposal: {
      ...base.proposal,
      brandId: null,
      foodTypeId: null,
      name: 'Professional Facility Dog',
      labelComposition: null,
      packagings: [{ netWeightG: 17000, ean: '3182550846127' }],
    },
    opff: {
      ...base.opff,
      brands: 'Royal Canin',
      quantity: '17 kg',
      categories: ['en:dog-and-cat-food', 'en:dog-food', 'en:pet-food'],
      completeness: 35,
      ingredientsCompleted: false,
      nutritionFactsCompleted: false,
      lastModifiedOn: '2022-10-15',
    },
  };
}

describe('barcodeError', () => {
  it('checks the barcode before any request (E9, annotation 1)', () => {
    expect(barcodeError(' 3182550846127 ')).toBeNull();
    expect(barcodeError('')).toBe('Indiquez le code-barres.');
    for (const code of ['3182550846128', '31825508461', 'abc']) {
      expect(barcodeError(code)).toBe('Code-barres invalide : vérifiez les chiffres et la clé de contrôle.');
    }
  });
});

describe('importErrors', () => {
  const problem = (status, code) => new ApiError({ status, code });

  it('gives the French message of each error of the API (E9, annotation 2)', () => {
    expect(importErrors(problem(409, 'BARCODE_ALREADY_USED')).fields.barcode).toBe(
      'Ce code-barres est déjà utilisé par le format d’un produit du catalogue.',
    );
    expect(importErrors(problem(404, 'UNKNOWN_BARCODE')).fields.barcode).toBe(
      'Code-barres inconnu sur Open Pet Food Facts.',
    );
    expect(importErrors(problem(422, 'NOT_PET_FOOD')).fields.barcode).toBe(
      'Ce produit n’est pas un aliment pour animaux.',
    );
    expect(importErrors(problem(503, 'OPFF_RATE_LIMITED')).form).toMatch(/Réessayez dans une minute/);
    expect(importErrors(problem(502, 'OPFF_UNAVAILABLE')).form).toMatch(/indisponible\. Réessayez plus tard/);
    expect(importErrors(problem(504, 'OPFF_TIMEOUT')).form).toMatch(/n’a pas répondu à temps/);
    expect(importErrors(new TypeError('Failed to fetch')).form).toBe(NETWORK_ERROR_MESSAGE);
  });
});

describe('Display of the data received (E9)', () => {
  it('summarises the quality of incomplete data, as on the wireframe', () => {
    expect(qualitySummary(royalCanin().opff)).toEqual({
      incomplete: true,
      lines: [
        'Données incomplètes : complétude de 35 %.',
        'Ingrédients et valeurs nutritionnelles non renseignés.',
        'Dernière modification sur Open Pet Food Facts : 15/10/2022.',
      ],
    });
    expect(qualitySummary({ ...ultima().opff, nutritionFactsCompleted: false }).lines.slice(0, 2)).toEqual([
      'Données incomplètes : complétude de 57,5 %.',
      'Valeurs nutritionnelles non renseignées.',
    ]);
  });

  it('names the category, the countries and the weight in French', () => {
    expect(categoryLabel(ultima().opff.categories)).toBe('Croquettes pour chiens');
    expect(categoryLabel(royalCanin().opff.categories)).toBe('Nourriture pour chiens');
    expect(categoryLabel([])).toBe('Non renseignée');
    expect(countriesLabel(['en:france', 'en:belgium', 'en:japan'])).toBe('France, Belgique, japan');
    expect(weightLabel(royalCanin())).toBe('17 kg');
    expect(weightLabel(ultima())).toBe('Non renseigné');
    const unreadable = ultima();
    unreadable.opff.quantity = '3 x 400 g';
    expect(weightLabel(unreadable)).toBe('Non reconnu (« 3 x 400 g »)');
  });

  it('only accepts a pending import in the product form', () => {
    expect(closedImportMessage(ultima())).toBeNull();
    expect(closedImportMessage(ultima({ status: 'mapped', productId: 42 }))).toBe(
      'Cet import a déjà servi à créer un produit.',
    );
    expect(closedImportMessage(ultima({ status: 'rejected' }))).toMatch(/^Cet import a été rejeté/);
  });
});

describe('importToForm (E9, annotation 5)', () => {
  it('fills the product form with the proposal, never verified', () => {
    const form = importToForm(ultima(), options);

    expect(form).toMatchObject({
      version: null,
      brandId: '7',
      productLineId: '',
      speciesId: '1',
      foodTypeId: '1',
      name: 'Aliment pour chien Ultima Spécial Mini Senior (1-10kg)',
      slug: 'ultima-aliment-pour-chien-ultima-special-mini-senior-1-10kg',
      slugEdited: false,
      labelComposition: 'blé complet (8%), farine de maïs',
      verified: false,
      ingredients: [],
      constituents: {},
      additives: [],
    });
    expect(form.packagings).toEqual([{ key: expect.any(String), id: undefined, netWeightG: '', ean: '3700260215691' }]);
    expect(form.sources).toEqual([
      {
        key: expect.any(String),
        sourceType: 'open_pet_food_facts',
        url: 'https://world.openpetfoodfacts.org/product/3700260215691',
        consultedOn: '2026-12-10',
        externalId: '3700260215691',
      },
    ]);
  });

  it('asks for what the import does not give before sending: product line, weight', () => {
    const form = importToForm(ultima(), options);
    expect(validateProductForm(form, options)).toEqual({
      productLineId: 'Choisissez la gamme.',
      'packagings.0.netWeightG': 'Indiquez le poids net en grammes, de 1 à 100 000.',
    });

    const completed = { ...form, productLineId: '12', packagings: [{ ...form.packagings[0], netWeightG: '3000' }] };
    expect(validateProductForm(completed, options)).toEqual({});
    expect(formToPayload(completed, options)).toMatchObject({
      productLineId: 12,
      verificationStatus: 'unverified',
      packagings: [{ netWeightG: 3000, ean: '3700260215691' }],
      sources: [{ sourceType: 'open_pet_food_facts', externalId: '3700260215691' }],
    });
  });

  it('leaves empty what was not recognised, with a note for each', () => {
    const imported = royalCanin();
    const form = importToForm(imported, options);

    expect(form).toMatchObject({
      brandId: '',
      foodTypeId: '',
      labelComposition: '',
      slug: 'professional-facility-dog',
    });
    expect(form.packagings[0].netWeightG).toBe('17000');
    expect(importNotes(imported)).toEqual([
      'Vérifiez chaque valeur sur l’étiquette officielle : le produit sera créé en brouillon, non vérifié (RG-19).',
      'Les constituants analytiques et les additifs ne sont pas importés : saisissez-les depuis l’étiquette.',
      'La marque « Royal Canin » n’a pas été trouvée dans le catalogue : choisissez-la, ou créez-la dans « Marques et gammes ».',
      'Le type d’aliment n’a pas été reconnu : vérifiez qu’il s’agit bien de croquettes.',
    ]);
    expect(importNotes(ultima())).toContain('Le poids net n’est pas connu : indiquez-le dans le format.');
  });
});
