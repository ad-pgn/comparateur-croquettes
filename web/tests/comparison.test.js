import { describe, expect, it } from 'vitest';
import {
  addProduct,
  compareHref,
  comparisonNameError,
  savedComparisonHref,
  savedComparisonMeta,
  FULL_SELECTION_MESSAGE,
  isSelected,
  parseSelection,
  removeProduct,
  selectionLabel,
} from '../src/lib/comparison';

const product = (id) => ({ id, slug: `produit-${id}`, name: `Produit ${id}`, brand: 'Marque A' });

describe('Selection of products to compare (US-06, RG-13)', () => {
  it('adds a product once, and removes it', () => {
    const { selection } = addProduct([product(12)], { ...product(15), extra: 'not kept' });

    expect(selection).toEqual([product(12), product(15)]);
    expect(isSelected(selection, 15)).toBe(true);
    // Already there: nothing changes.
    expect(addProduct(selection, product(15))).toEqual({ selection, refused: false });
    expect(removeProduct(selection, 12)).toEqual([product(15)]);
  });

  it('refuses a fifth product, with an explicit message', () => {
    const full = [12, 15, 21, 30].map(product);

    expect(addProduct(full, product(31))).toEqual({ selection: full, refused: true });
    expect(FULL_SELECTION_MESSAGE).toBe(
      'Vous comparez déjà 4 produits, le maximum. Retirez-en un pour ajouter celui-ci.',
    );
  });

  it('reads the stored selection, and drops what is not a valid product', () => {
    const stored = JSON.stringify([
      product(12),
      product(12),
      { id: '15', slug: 'a', name: 'b', brand: 'c' },
      { id: 16, slug: '', name: 'b', brand: 'c' },
      null,
      ...[21, 30, 31, 32].map(product),
    ]);

    expect(parseSelection(stored).map((item) => item.id)).toEqual([12, 21, 30, 31]);
    for (const raw of [null, '', '{"id":1}', 'pas du JSON']) {
      expect(parseSelection(raw)).toEqual([]);
    }
  });

  it('gives the address of the comparator and the number of products', () => {
    expect(compareHref([])).toBe('/comparer');
    expect(compareHref([product(12), product(15)])).toBe('/comparer?produits=12,15');
    expect(selectionLabel(1)).toBe('1 produit sélectionné');
    expect(selectionLabel(3)).toBe('3 produits sélectionnés');
  });

  it('checks the name of a comparison to save (US-12)', () => {
    expect(comparisonNameError('  Pour Filou ')).toBeNull();
    expect(comparisonNameError('   ')).toBe('Indiquez un nom pour retrouver cette comparaison.');
    expect(comparisonNameError('x'.repeat(100))).toBeNull();
    expect(comparisonNameError('x'.repeat(101))).toBe('Indiquez un nom de 100 caractères au plus.');
  });

  it('describes a saved comparison and reopens it with all its products (US-13)', () => {
    const saved = {
      // 23:30 in UTC on 13 December is 14 December in France.
      createdAt: '2026-12-13T23:30:00.000Z',
      products: [{ id: 15 }, { id: 21, withdrawn: true }, { id: 12 }],
    };

    expect(savedComparisonMeta(saved)).toBe('Enregistrée le 14/12/2026 · 3 produits');
    expect(savedComparisonHref(saved)).toBe('/comparer?produits=15,21,12');
  });
});
