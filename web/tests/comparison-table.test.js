import { describe, expect, it } from 'vitest';
import { readCompareIds, sameSelection, selectionOf } from '../src/lib/comparison';
import {
  comparisonGroups,
  comparisonTitle,
  constituentRowsOf,
  DRY_MATTER_NOTE,
  unavailableMessage,
} from '../src/lib/comparison-table';

/** Comparison as the API gives it (`GET /api/products/compare`). */
const product = (id, extra = {}) => ({
  id,
  slug: `marque-a-${id}`,
  name: `Produit ${id}`,
  brand: { name: 'Marque A', slug: 'marque-a' },
  productLine: { name: 'Essentielle', slug: 'essentielle' },
  lifeStages: ['Adulte'],
  bodySizes: ['Moyen', 'Grand'],
  specificNeeds: [],
  grainFree: false,
  hasColorants: false,
  hasPreservatives: true,
  firstIngredients: ['poulet (26 %)', 'riz', 'maïs'],
  constituents: { protein: { amount: 26, mark: 'lowest' } },
  bestPrice: {
    pricePerKg: 4.6,
    price: 68.99,
    netWeightG: 15000,
    seller: { name: 'Zooplus' },
    recordedOn: '2026-08-01',
    isOutdated: true,
    mark: 'lowest',
  },
  verificationStatus: 'verified',
  consultedOn: '2026-11-02',
  ...extra,
});
const COMPARISON = {
  products: [
    product(15),
    product(12, {
      bodySizes: ['Très petit', 'Petit', 'Moyen', 'Grand', 'Géant'],
      grainFree: true,
      firstIngredients: [],
      constituents: { protein: { amount: 30, mark: 'highest' }, energy: { amount: 3800, mark: null } },
      bestPrice: null,
      verificationStatus: 'unverified',
      consultedOn: null,
    }),
  ],
  constituents: [
    { code: 'protein', name: 'Protéines brutes', unit: '%' },
    { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg' },
  ],
  unavailableIds: [],
};

/** Cells of a row, as « text » or « text (mark) ». */
function cells(groups, key) {
  const row = groups.flatMap((group) => group.rows).find((item) => item.key === key);
  return row.cells.map((cell) => (cell.mark ? `${cell.text} (${cell.mark})` : cell.text));
}

describe('Comparator (US-07, RG-12)', () => {
  it('reads the products of the address: different ids, 4 at most', () => {
    expect(readCompareIds('12,15,12,21')).toEqual([12, 15, 21]);
    expect(readCompareIds('1,2,3,4,5')).toEqual([1, 2, 3, 4]);
    expect(readCompareIds(['12,15', '30'])).toEqual([12, 15]);
    for (const value of [undefined, '', '12,abc', '-1,2', '0']) {
      expect(readCompareIds(value)).toEqual([]);
    }
  });

  it('makes the selection of the products shown', () => {
    const selection = selectionOf(COMPARISON.products);

    expect(selection[0]).toEqual({ id: 15, slug: 'marque-a-15', name: 'Produit 15', brand: 'Marque A' });
    expect(sameSelection(selection, [...selection])).toBe(true);
    expect(sameSelection(selection, [...selection].reverse())).toBe(false);
  });

  it('aligns the criteria row by row, with the marks given by the API', () => {
    const groups = comparisonGroups(COMPARISON);

    expect(groups.map((group) => group.label)).toEqual([
      'Prix',
      'Constituants analytiques',
      'Pour quels chiens',
      'Composition',
      'Sources',
    ]);
    expect(cells(groups, 'pricePerKg')).toEqual(['4,60 €/kg (lowest)', 'Aucun prix relevé']);
    const price = groups[0].rows[0].cells[0];
    expect(price).toMatchObject({ detail: 'Zooplus · 01/08/2026', outdated: true });
    expect(cells(groups, 'packaging')).toEqual(['Sac de 15 kg', '—']);
    expect(cells(groups, 'protein')).toEqual(['26 % (lowest)', '30 % (highest)']);
    // The moisture is always shown; a value that is not declared is not invented.
    expect(cells(groups, 'moisture')).toEqual(['Non déclaré', 'Non déclaré']);
    expect(cells(groups, 'energy')).toEqual(['Non déclaré', '3 800 kcal/kg']);
    expect(cells(groups, 'bodySizes')).toEqual(['Moyen / Grand', 'Toutes tailles']);
    expect(cells(groups, 'specificNeeds')).toEqual(['—', '—']);
    expect(cells(groups, 'grainFree')).toEqual(['Non', 'Oui']);
    expect(cells(groups, 'preservatives')).toEqual(['Oui', 'Oui']);
    expect(cells(groups, 'firstIngredients')).toEqual(['poulet (26 %), riz, maïs', '—']);
    expect(cells(groups, 'data')).toEqual(['Vérifiées · 02/11/2026', 'Non vérifiées']);
  });

  it('switches the constituents to dry matter, with their own marks (US-08, RG-07)', () => {
    const comparison = {
      ...COMPARISON,
      products: [
        product(15, {
          constituents: {
            protein: { amount: 26, mark: 'lowest', dryMatter: { amount: 28.26, mark: 'highest' } },
            moisture: { amount: 8, mark: null, dryMatter: null },
          },
        }),
        product(12, {
          constituents: {
            protein: { amount: 25, mark: 'highest', dryMatter: { amount: 27.17, mark: 'lowest' } },
            moisture: { amount: 8, mark: null, dryMatter: null },
          },
        }),
        product(30, { constituents: { protein: { amount: 30, mark: null, dryMatter: null } } }),
      ],
      constituents: [
        { code: 'protein', name: 'Protéines brutes', unit: '%' },
        { code: 'moisture', name: 'Humidité', unit: '%' },
      ],
    };

    const groups = comparisonGroups(comparison, 'dryMatter');

    expect(cells(groups, 'protein')).toEqual(['28,26 % (highest)', '27,17 % (lowest)', 'Non calculable']);
    // Dry matter is what remains without the water: no moisture row; the note explains it.
    expect(groups.find((group) => group.key === 'constituents').rows.map((row) => row.key)).toEqual(['protein']);
    expect(DRY_MATTER_NOTE).toMatch(/^Valeurs recalculées sans l’eau, avec l’humidité de chaque produit/);
    // The price does not change.
    expect(cells(groups, 'pricePerKg')).toEqual(cells(comparisonGroups(comparison), 'pricePerKg'));
  });

  it('puts the moisture after the mandatory constituents when no product declares it', () => {
    const rows = constituentRowsOf([
      { code: 'protein', name: 'Protéines brutes', unit: '%' },
      { code: 'ash', name: 'Cendres brutes', unit: '%' },
      { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg' },
    ]);

    expect(rows.map((row) => row.code)).toEqual(['protein', 'ash', 'moisture', 'energy']);
    // On dry matter, never: neither declared nor added.
    expect(constituentRowsOf(rows, 'dryMatter').map((row) => row.code)).toEqual(['protein', 'ash', 'energy']);
  });

  it('writes the title and the message of the products no longer available', () => {
    expect(comparisonTitle(3)).toBe('Comparer 3 produits');
    expect(unavailableMessage(1)).toBe(
      'Un produit de cette comparaison n’est plus disponible : il a été retiré de votre sélection.',
    );
    expect(unavailableMessage(2)).toMatch(/^2 produits de cette comparaison ne sont plus disponibles/);
  });
});
