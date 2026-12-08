import { describe, expect, it } from 'vitest';
import { findReference, REFERENCES } from '../src/lib/references.js';
import { countLabel, formFields, initialValues, listMessages, toPayload, validateItem } from '../src/lib/item-form.js';

const ingredients = findReference('ingredients');
const additives = findReference('additives');
const constituents = findReference('constituents');

describe('Reference definitions', () => {
  it('covers the six lists of the API', () => {
    expect(REFERENCES.map((reference) => reference.slug)).toEqual([
      'ingredients',
      'additives',
      'constituents',
      'specific-needs',
      'life-stages',
      'body-sizes',
    ]);
    expect(findReference('colours')).toBeUndefined();
  });

  it('writes the number of items in words', () => {
    expect(countLabel(ingredients, 0)).toBe('0 ingrédient');
    expect(countLabel(ingredients, 1)).toBe('1 ingrédient');
    expect(countLabel(findReference('specific-needs'), 3)).toBe('3 besoins spécifiques');
  });

  it('leaves out the code of a constituent when it is updated', () => {
    expect(formFields(constituents, 'create').map((field) => field.name)).toContain('code');
    expect(formFields(constituents, 'edit').map((field) => field.name)).not.toContain('code');
  });
});

describe('initialValues', () => {
  it('starts with empty values, and fills them from an item', () => {
    expect(initialValues(additives)).toEqual({ name: '', euCode: '', category: '', functionalGroup: '' });
    expect(
      initialValues(constituents, { code: 'ash', name: 'Cendres', unit: '%', displayOrder: 4, isMandatory: true }),
    ).toEqual({ code: 'ash', name: 'Cendres', unit: '%', displayOrder: '4', isMandatory: true });
  });
});

describe('validateItem', () => {
  it('asks for the required fields, in French', () => {
    expect(validateItem(ingredients, { name: '  ' }, 'create')).toEqual({ name: 'Indiquez le nom.' });
    expect(validateItem(additives, initialValues(additives), 'create')).toEqual({
      name: 'Indiquez le nom.',
      category: 'Choisissez la catégorie.',
    });
  });

  it('asks for every required field of a constituent', () => {
    expect(Object.values(validateItem(constituents, initialValues(constituents), 'create'))).toEqual([
      'Indiquez le code technique.',
      'Indiquez le nom.',
      'Indiquez l’unité.',
      'Indiquez l’ordre d’affichage.',
    ]);
  });

  it('checks that the display order is a whole number', () => {
    const values = { ...initialValues(constituents), code: 'zinc', name: 'Zinc', unit: 'mg/kg', displayOrder: '2,5' };
    expect(validateItem(constituents, values, 'create')).toEqual({ displayOrder: 'Indiquez un nombre entier.' });
  });
});

describe('listMessages', () => {
  it('agrees the messages with the gender of the items', () => {
    expect(listMessages(ingredients).added('Riz')).toBe('Ingrédient « Riz » ajouté.');
    expect(listMessages(ingredients).empty).toBe('Aucun ingrédient pour le moment.');
    expect(listMessages(constituents).inUse('2 produits')).toBe(
      'Ce constituant est utilisé par 2 produits : il ne peut pas être supprimé.',
    );
  });
});

describe('toPayload', () => {
  it('trims the text, converts the numbers and sends null for an empty optional field', () => {
    expect(
      toPayload(additives, { name: ' BHT ', euCode: '', category: 'technological', functionalGroup: ' ' }, 'create'),
    ).toEqual({ name: 'BHT', euCode: null, category: 'technological', functionalGroup: null });
    expect(
      toPayload(
        constituents,
        { code: 'zinc', name: 'Zinc', unit: 'mg/kg', displayOrder: '11', isMandatory: false },
        'edit',
      ),
    ).toEqual({ name: 'Zinc', unit: 'mg/kg', displayOrder: 11, isMandatory: false });
  });
});
