import { describe, expect, it } from 'vitest';
import { favoriteLoginPath, favoriteMeta, readFavoriteParam } from '../src/lib/favorites';
import { loginPath } from '../src/lib/safe-return-path';

const item = {
  id: 12,
  name: 'Maxi Adult',
  brand: { name: 'Marque A' },
  productLine: { name: 'Essentielle' },
  withdrawn: false,
  bestPrice: { pricePerKg: 4.6 },
};

describe('Favourites (US-11)', () => {
  it('sends a visitor to the login page, which brings the visitor back and adds the product', () => {
    expect(favoriteLoginPath(loginPath('/croquettes?tri=prix'), 12)).toBe(
      '/connexion?retour=%2Fcroquettes%3Ftri%3Dprix&favori=12',
    );
    expect(favoriteLoginPath(loginPath('/'), 12)).toBe('/connexion?favori=12');
  });

  it('reads the product to add after the login: a positive whole number only', () => {
    expect(readFavoriteParam('12')).toBe(12);
    for (const value of [null, '', '0', '-3', '1.5', '12abc', '12345678901']) {
      expect(readFavoriteParam(value)).toBeNull();
    }
  });

  it('writes the brand, the product line and the price of a favourite; no price for a withdrawn product', () => {
    expect(favoriteMeta(item)).toBe('Marque A · Essentielle · 4,60 €/kg');
    expect(favoriteMeta({ ...item, bestPrice: null })).toBe('Marque A · Essentielle · Aucun prix relevé');
    expect(favoriteMeta({ ...item, withdrawn: true, bestPrice: null })).toBe('Marque A · Essentielle');
  });
});
