import { describe, expect, it } from 'vitest';
import {
  comparisonCsv,
  csvField,
  exportFileName,
  printedLine,
  todayInFrance,
  VETERINARY_NOTICE,
} from '../src/lib/comparison-export';

const product = (id, name, extra = {}) => ({
  id,
  slug: `marque-a-${id}`,
  name,
  brand: { name: 'Marque A', slug: 'marque-a' },
  productLine: { name: 'Essentielle', slug: 'essentielle' },
  lifeStages: ['Adulte'],
  bodySizes: [],
  specificNeeds: [],
  grainFree: false,
  hasColorants: false,
  hasPreservatives: false,
  firstIngredients: ['poulet (26 %)', 'riz', 'maïs'],
  constituents: {
    protein: { amount: 26, mark: 'lowest', dryMatter: { amount: 28.26, mark: 'highest' } },
    moisture: { amount: 8, mark: null, dryMatter: null },
  },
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
    product(15, 'Maxi Adult'),
    product(12, 'Mini; "Adult"', {
      constituents: { protein: { amount: 30, mark: 'highest', dryMatter: null } },
      bestPrice: null,
    }),
  ],
  constituents: [
    { code: 'protein', name: 'Protéines brutes', unit: '%' },
    { code: 'moisture', name: 'Humidité', unit: '%' },
  ],
  unavailableIds: [],
};
const OPTIONS = { basis: 'asFed', url: 'https://www.exemple.fr/comparer?produits=15,12', day: '2026-12-13' };

/** Rows of the file, without the byte order mark. */
const linesOf = (csv) => csv.replace(/^﻿/, '').trimEnd().split('\r\n');

describe('Export of a comparison (US-C4)', () => {
  it('writes a file for a French spreadsheet: byte order mark, semicolons, CRLF', () => {
    const csv = comparisonCsv(COMPARISON, OPTIONS);

    expect(csv.startsWith('﻿Comparaison de croquettes;;')).toBe(true);
    expect(csv.endsWith('\r\n')).toBe(true);
    const lines = linesOf(csv);
    expect(lines.slice(1, 4)).toEqual([
      'Valeurs;Valeurs brutes, déclarées sur l’étiquette;',
      'Exportée le;13/12/2026;',
      'Adresse;https://www.exemple.fr/comparer?produits=15,12;',
    ]);
    // A name holding a separator or a quote is quoted.
    expect(lines).toContain('Critère;Maxi Adult;"Mini; ""Adult"""');
    expect(lines.at(-1)).toBe(VETERINARY_NOTICE);
  });

  it('repeats the table shown, with the marks written in full', () => {
    const lines = linesOf(comparisonCsv(COMPARISON, OPTIONS));

    expect(lines).toContain(
      'Prix au kilo le plus bas;4,60 €/kg (valeur la plus basse) – Zooplus · 01/08/2026 – à actualiser;Aucun prix relevé',
    );
    expect(lines).toContain('Protéines brutes;26 % (valeur la plus basse);30 % (valeur la plus haute)');
    expect(lines).toContain('Constituants analytiques;;');

    // On dry matter, as on the screen (US-08).
    const dry = linesOf(comparisonCsv(COMPARISON, { ...OPTIONS, basis: 'dryMatter' }));
    expect(dry[1]).toBe('Valeurs;Constituants sur matière sèche (RG-07);');
    expect(dry).toContain('Protéines brutes;28,26 % (valeur la plus haute);Non calculable');
    // Without the moisture row, the file says how the values are calculated; as fed, no such line.
    expect(dry.some((line) => line.startsWith('Humidité;'))).toBe(false);
    expect(dry.some((line) => line.startsWith('Valeurs recalculées sans l’eau'))).toBe(true);
    expect(lines.some((line) => line.startsWith('Humidité;'))).toBe(true);
    expect(lines.some((line) => line.startsWith('Valeurs recalculées sans l’eau'))).toBe(false);
  });

  it('keeps a spreadsheet from reading a text as a formula', () => {
    expect(csvField('=HYPERLINK("http://exemple.fr")')).toBe('"\'=HYPERLINK(""http://exemple.fr"")"');
    expect(csvField('+33')).toBe("'+33");
    expect(csvField('-')).toBe("'-");
    expect(csvField('Poulet')).toBe('Poulet');
  });

  it('names the file and the printed version with the day in France', () => {
    // 23:30 in UTC on 13 December is already 14 December in France.
    expect(todayInFrance(new Date('2026-12-13T23:30:00Z'))).toBe('2026-12-14');
    expect(exportFileName('2026-12-13')).toBe('comparaison-croquettes-2026-12-13.csv');
    expect(printedLine('2026-12-13', 'https://www.exemple.fr/comparer?produits=15,12')).toBe(
      'Comparaison imprimée le 13/12/2026 depuis https://www.exemple.fr/comparer?produits=15,12',
    );
  });
});
