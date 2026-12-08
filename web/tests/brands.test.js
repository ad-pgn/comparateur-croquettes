import { describe, expect, it } from 'vitest';
import { BRANDS, PRODUCT_LINES, websiteHost } from '../src/lib/brands.js';
import { initialValues, listMessages, toPayload, validateItem } from '../src/lib/item-form.js';

describe('Brands and product lines (US-16)', () => {
  it('shows the host of the website only', () => {
    expect(websiteHost('https://www.exemple.fr/chien/croquettes')).toBe('www.exemple.fr');
    expect(websiteHost('pas une adresse')).toBe('pas une adresse');
  });

  it('agrees the messages in the feminine', () => {
    const messages = listMessages(BRANDS);
    expect(messages.add).toBe('Ajouter une marque');
    expect(messages.empty).toBe('Aucune marque pour le moment.');
    expect(messages.deleted('Exemple')).toBe('Marque « Exemple » supprimée.');
    expect(listMessages(PRODUCT_LINES).inUse('3 produits')).toBe(
      'Cette gamme est utilisée par 3 produits : elle ne peut pas être supprimée.',
    );
  });

  it('checks the website address before sending, and sends null when it is empty', () => {
    const values = { ...initialValues(BRANDS), name: 'Exemple' };
    expect(validateItem(BRANDS, { ...values, websiteUrl: 'www.exemple.fr' }, 'create')).toEqual({
      websiteUrl: 'Indiquez une adresse web complète, par exemple https://www.exemple.fr.',
    });
    expect(validateItem(BRANDS, { ...values, websiteUrl: 'https://www.exemple.fr' }, 'create')).toEqual({});
    expect(toPayload(BRANDS, values, 'create')).toEqual({ name: 'Exemple', websiteUrl: null });
  });
});
