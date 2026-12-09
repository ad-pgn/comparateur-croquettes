import { describe, expect, it } from 'vitest';
import {
  apiErrorsToForm,
  emptyProductForm,
  fieldId,
  fieldLabel,
  formToPayload,
  moveRow,
  newIngredientRow,
  newPackagingRow,
  newSourceRow,
  parseDecimal,
  productLinesOf,
  productToForm,
  proposedSlug,
  validateProductForm,
} from '../src/lib/product-form.js';

const options = {
  brands: [
    { id: 3, name: 'Marque Ä', productLines: [{ id: 7, name: 'Essentielle' }] },
    { id: 4, name: 'Autre', productLines: [] },
  ],
  species: [{ id: 1, name: 'Chien' }],
  foodTypes: [{ id: 1, name: 'Croquettes' }],
  constituents: [
    { id: 1, code: 'protein', name: 'Protéines brutes', unit: '%' },
    { id: 2, code: 'fat', name: 'Matières grasses brutes', unit: '%' },
    { id: 10, code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg' },
  ],
};

/** A filled form, valid. */
function filledForm() {
  return {
    ...emptyProductForm(options),
    brandId: '3',
    productLineId: '7',
    name: 'Adulte grand chien',
    ingredients: [
      { ...newIngredientRow(), ingredientId: '11', percentage: '26,5', labelWording: ' volaille ' },
      { ...newIngredientRow(), ingredientId: '12' },
    ],
    constituents: { 1: '26', 2: '', 10: '3937' },
    packagings: [{ ...newPackagingRow(), netWeightG: '12000', ean: '2000000000008' }],
    sources: [{ ...newSourceRow(), consultedOn: '2026-10-17' }],
  };
}

describe('Product form (US-17)', () => {
  it('starts with the only species and food type chosen', () => {
    expect(emptyProductForm(options)).toMatchObject({ speciesId: '1', foodTypeId: '1', version: null });
  });

  it('proposes the slug from the brand and the name, and lists the lines of the chosen brand', () => {
    expect(proposedSlug(filledForm(), options)).toBe('marque-a-adulte-grand-chien');
    expect(productLinesOf(filledForm(), options)).toEqual([{ id: 7, name: 'Essentielle' }]);
    expect(productLinesOf({ ...filledForm(), brandId: '' }, options)).toEqual([]);
  });

  it('reads decimals typed with a comma or a point', () => {
    expect(parseDecimal('1,3')).toBe(1.3);
    expect(parseDecimal(' 26.5 ')).toBe(26.5);
    expect(parseDecimal('-1')).toBeNaN();
    expect(parseDecimal('1,2,3')).toBeNaN();
  });

  it('accepts a valid form and builds the body of the request', () => {
    const form = filledForm();
    expect(validateProductForm(form, options)).toEqual({});
    expect(formToPayload(form, options)).toMatchObject({
      productLineId: 7,
      speciesId: 1,
      foodTypeId: 1,
      name: 'Adulte grand chien',
      labelComposition: null,
      verificationStatus: 'unverified',
      ingredients: [
        { ingredientId: 11, percentage: 26.5, labelWording: 'volaille' },
        { ingredientId: 12, percentage: null, labelWording: null },
      ],
      constituents: [
        { constituentId: 1, amount: 26 },
        { constituentId: 10, amount: 3937 },
      ],
      packagings: [{ netWeightG: 12000, ean: '2000000000008' }],
      sources: [{ sourceType: 'manufacturer_website', url: null, consultedOn: '2026-10-17', externalId: null }],
    });
    expect(formToPayload(form, options)).not.toHaveProperty('slug');
    expect(formToPayload(form, options)).not.toHaveProperty('version');
  });

  it('reports every invalid field, with the path used by the API', () => {
    const form = {
      ...filledForm(),
      productLineId: '',
      name: ' ',
      slug: 'Mon Slug',
      ingredients: [
        { ...newIngredientRow(), ingredientId: '11', percentage: '101' },
        { ...newIngredientRow(), ingredientId: '11' },
      ],
      constituents: { 1: 'beaucoup' },
      packagings: [
        { ...newPackagingRow(), netWeightG: '1,5', ean: '2000000000009' },
        { ...newPackagingRow(), netWeightG: '3000', ean: '2000000000008' },
        { ...newPackagingRow(), netWeightG: '4000', ean: '2000000000008' },
      ],
      sources: [{ ...newSourceRow(), url: 'exemple.fr', consultedOn: '2999-01-01' }],
    };

    expect(Object.keys(validateProductForm(form, options))).toEqual([
      'productLineId',
      'name',
      'slug',
      'ingredients.1.ingredientId',
      'ingredients.0.percentage',
      'constituents.1',
      'packagings.0.netWeightG',
      'packagings.0.ean',
      'packagings.2.ean',
      'sources.0.url',
      'sources.0.consultedOn',
    ]);
  });

  it('fills the form with a product read from the API, and gives it back with its version', () => {
    const product = {
      version: 4,
      brand: { id: 3, name: 'Marque Ä' },
      productLine: { id: 7, name: 'Essentielle' },
      speciesId: 1,
      foodTypeId: 1,
      name: 'Adulte',
      slug: 'marque-a-adulte',
      grainFree: true,
      verificationStatus: 'verified',
      lifeStageIds: [2],
      bodySizeIds: [],
      specificNeedIds: [],
      labelComposition: 'volaille, riz',
      ingredients: [{ ingredientId: 11, percentage: 1.3, labelWording: null }],
      constituents: [{ constituentId: 1, amount: 26.5 }],
      additives: [],
      packagings: [{ id: 9, netWeightG: 12000, ean: null }],
      sources: [],
    };

    const form = productToForm(product);

    expect(form).toMatchObject({ brandId: '3', slugEdited: true, verified: true, constituents: { 1: '26,5' } });
    expect(form.ingredients[0].percentage).toBe('1,3');
    expect(formToPayload(form, options)).toMatchObject({
      version: 4,
      slug: 'marque-a-adulte',
      packagings: [{ id: 9, netWeightG: 12000, ean: null }],
    });
  });

  it('translates the errors of the API, and gives back the constituent of an error', () => {
    const form = filledForm();
    const errors = apiErrorsToForm(
      [
        { field: 'constituents.1.amount', message: 'Must be at least 0.' },
        { field: 'slug', message: 'Already used.' },
        { field: 'ingredients.0.ingredientId', message: 'Unknown item.' },
      ],
      form,
      options,
    );

    expect(errors).toEqual({
      'constituents.10': 'Cette valeur n’est pas valide.',
      slug: 'Ce slug est déjà utilisé par un autre produit.',
      'ingredients.0.ingredientId': 'Cet élément n’existe plus : rechargez le formulaire.',
    });
  });

  it('names the fields of the summary of the errors, and builds the ids of the controls', () => {
    expect(fieldLabel('productLineId', options)).toBe('Gamme');
    expect(fieldLabel('ingredients.1.percentage', options)).toBe('Ingrédient 2');
    expect(fieldLabel('constituents.10', options)).toBe('Énergie métabolisable');
    expect(fieldId('ingredients.1.percentage')).toBe('product-ingredients-1-percentage');
  });

  it('moves a row up or down, and does nothing at the ends', () => {
    expect(moveRow(['a', 'b', 'c'], 1, -1)).toEqual(['b', 'a', 'c']);
    expect(moveRow(['a', 'b', 'c'], 1, 1)).toEqual(['a', 'c', 'b']);
    expect(moveRow(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
  });
});

describe('Status of a product (US-21)', () => {
  it('offers « Publier » only when the conditions of RG-10 are met', async () => {
    const { statusActions } = await import('../src/lib/products.js');
    const labels = (status, ready) => statusActions(status, ready).map((action) => action.label);

    expect(labels('draft', true)).toEqual(['Publier', 'Archiver']);
    expect(labels('draft', false)).toEqual(['Archiver']);
    expect(labels('published', true)).toEqual(['Dépublier', 'Archiver']);
    expect(labels('archived', true)).toEqual(['Remettre en brouillon']);
  });

  it('writes the missing conditions in French, with the name of the constituents', async () => {
    const { publicationGapLabel } = await import('../src/lib/products.js');

    expect(publicationGapLabel({ field: 'constituents.protein' }, options)).toBe(
      'Constituant obligatoire non renseigné : Protéines brutes',
    );
    expect(publicationGapLabel({ field: 'priceRecords' }, options)).toBe('Au moins un relevé de prix');
  });
});
