import { describe, expect, it } from 'vitest';
import {
  emptyPriceRecordForm,
  formatDay,
  formatPrice,
  formatPricePerKg,
  formatWeight,
  priceTypeLabel,
  toPriceRecordPayload,
  validatePriceRecordForm,
} from '../src/lib/prices.js';

describe('Price records (US-19)', () => {
  it('writes prices, weights and dates in French', () => {
    expect(formatPrice(59.9)).toMatch(/^59,90\s€$/);
    expect(formatPricePerKg(4.99)).toMatch(/^4,99\s€\/kg$/);
    expect(formatWeight(400)).toBe('400 g');
    expect(formatWeight(1500)).toBe('1,5 kg');
    expect(formatWeight(12000)).toBe('12 kg');
    expect(formatDay('2026-10-17')).toBe('17/10/2026');
    expect(priceTypeLabel('rrp')).toBe('Prix conseillé de la marque');
  });

  it('checks a record before sending, and builds its body with a decimal comma', () => {
    const values = {
      ...emptyPriceRecordForm(),
      packagingId: '9',
      sellerId: '2',
      price: '59,90',
      recordedOn: '2026-10-17',
      url: ' https://www.exemple.fr/produit ',
    };
    expect(validatePriceRecordForm(values)).toEqual({});
    expect(toPriceRecordPayload(values)).toEqual({
      packagingId: 9,
      sellerId: 2,
      priceType: 'retailer',
      price: 59.9,
      recordedOn: '2026-10-17',
      url: 'https://www.exemple.fr/produit',
    });
  });

  it('reports every invalid field', () => {
    const errors = validatePriceRecordForm({
      ...emptyPriceRecordForm(),
      price: '59,999',
      recordedOn: '2999-01-01',
      url: 'exemple.fr',
    });
    expect(Object.keys(errors)).toEqual(['packagingId', 'sellerId', 'price', 'recordedOn', 'url']);
  });
});
