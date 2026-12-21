import { formatDay, formatPricePerKg } from './prices';
import { constituentValue, packagingLabel } from './product-page';

/**
 * Table of the comparator (US-07, US-08, screen E4): the rows, grouped as on the mockup, with one cell per product. Only
 * pure functions: they are unit tested. The values and the marks (highest, lowest) come from the API (RG-12): the
 * page only writes them.
 *
 * @typedef {object} Cell
 * @property {string} text
 * @property {string} [detail] Second line (source and date of a price).
 * @property {'highest' | 'lowest' | null} [mark]
 * @property {boolean} [muted] No value.
 * @property {boolean} [outdated] Price older than 90 days (RG-06).
 */

/** Explanation of the marks, also read by screen readers after a marked value. */
export const MARK_LABELS = { highest: 'valeur la plus haute', lowest: 'valeur la plus basse' };

/** The four mandatory constituents come first; as fed, the moisture is always shown, as on the product page. */
const MANDATORY = ['protein', 'fat', 'fibre', 'ash'];

const none = { text: '—', muted: true };

/**
 * Explanation under the table on dry matter (RG-07): the moisture row is not shown, each product is recalculated
 * with its own moisture.
 */
export const DRY_MATTER_NOTE =
  'Valeurs recalculées sans l’eau, avec l’humidité de chaque produit : valeur brute × 100 ÷ (100 − humidité). ' +
  'Passez en valeurs brutes pour voir l’humidité. « Non calculable » : humidité non déclarée sur l’étiquette.';

/**
 * Rows of constituents: those declared by at least one product, in their display order. As fed, the moisture is
 * always shown, after the mandatory ones when no product declares it. On dry matter, it is not shown: dry matter is
 * what remains without the water ({@link DRY_MATTER_NOTE}).
 *
 * @param {{ code: string, name: string, unit: string }[]} constituents Rows given by the API.
 * @param {'asFed' | 'dryMatter'} [basis]
 */
export function constituentRowsOf(constituents, basis = 'asFed') {
  if (basis === 'dryMatter') {
    return constituents.filter((row) => row.code !== 'moisture');
  }
  if (constituents.some((row) => row.code === 'moisture')) {
    return constituents;
  }
  const rows = [...constituents];
  const index = rows.filter((row) => MANDATORY.includes(row.code)).length;
  rows.splice(index, 0, { code: 'moisture', name: 'Humidité', unit: '%' });
  return rows;
}

/** « Oui » / « Non ». */
const yesNo = (value) => ({ text: value ? 'Oui' : 'Non' });

/** Names joined by « / », or a dash. */
const list = (items) => (items.length > 0 ? { text: items.join(' / ') } : none);

/**
 * Groups of rows of the table.
 *
 * @param {{ products: object[], constituents: object[] }} comparison Read from `GET /api/products/compare`.
 * @param {'asFed' | 'dryMatter'} [basis] Constituents as on the label, or on dry matter (US-08): a product without
 *   declared moisture shows « Non calculable ».
 * @returns {{ key: string, label: string, rows: { key: string, label: string, cells: Cell[] }[] }[]}
 */
export function comparisonGroups({ products, constituents }, basis = 'asFed') {
  const row = (key, label, cell) => ({ key, label, cells: products.map(cell) });
  return [
    {
      key: 'prices',
      label: 'Prix',
      rows: [
        row('pricePerKg', 'Prix au kilo le plus bas', ({ bestPrice }) =>
          bestPrice
            ? {
                text: formatPricePerKg(bestPrice.pricePerKg),
                detail: `${bestPrice.seller.name} · ${formatDay(bestPrice.recordedOn)}`,
                mark: bestPrice.mark,
                outdated: bestPrice.isOutdated,
              }
            : { text: 'Aucun prix relevé', muted: true },
        ),
        row('packaging', 'Format correspondant', ({ bestPrice }) =>
          bestPrice ? { text: packagingLabel(bestPrice.netWeightG) } : none,
        ),
      ],
    },
    {
      key: 'constituents',
      label: 'Constituants analytiques',
      rows: constituentRowsOf(constituents, basis).map((constituent) =>
        row(constituent.code, constituent.name, (product) => {
          const value = product.constituents[constituent.code];
          if (!value) {
            return { text: 'Non déclaré', muted: true };
          }
          if (basis === 'dryMatter') {
            return value.dryMatter
              ? {
                  text: constituentValue({ amount: value.dryMatter.amount, unit: constituent.unit }),
                  mark: value.dryMatter.mark,
                }
              : { text: 'Non calculable', muted: true };
          }
          return { text: constituentValue({ amount: value.amount, unit: constituent.unit }), mark: value.mark };
        }),
      ),
    },
    {
      key: 'targets',
      label: 'Pour quels chiens',
      rows: [
        row('lifeStages', 'Stade de vie', (product) => list(product.lifeStages)),
        row('bodySizes', 'Gabarit', (product) =>
          // The five sizes: as on the result cards.
          product.bodySizes.length === 5 ? { text: 'Toutes tailles' } : list(product.bodySizes),
        ),
        row('specificNeeds', 'Besoins spécifiques', (product) => list(product.specificNeeds)),
      ],
    },
    {
      key: 'composition',
      label: 'Composition',
      rows: [
        row('grainFree', 'Sans céréales', (product) => yesNo(product.grainFree)),
        row('colorants', 'Colorants déclarés', (product) => yesNo(product.hasColorants)),
        row('preservatives', 'Conservateurs déclarés', (product) => yesNo(product.hasPreservatives)),
        row('firstIngredients', 'Trois premiers ingrédients', (product) =>
          product.firstIngredients.length > 0 ? { text: product.firstIngredients.join(', ') } : none,
        ),
      ],
    },
    {
      key: 'sources',
      label: 'Sources',
      rows: [
        row('data', 'Données', (product) => ({
          text: [
            product.verificationStatus === 'verified' ? 'Vérifiées' : 'Non vérifiées',
            product.consultedOn ? formatDay(product.consultedOn) : null,
          ]
            .filter(Boolean)
            .join(' · '),
        })),
      ],
    },
  ];
}

/** Title of the page: « Comparer 3 produits ». */
export function comparisonTitle(count) {
  return `Comparer ${count} produits`;
}

/** Message for products no longer available (archived, or address changed by hand). */
export function unavailableMessage(count) {
  return count === 1
    ? 'Un produit de cette comparaison n’est plus disponible : il a été retiré de votre sélection.'
    : `${count} produits de cette comparaison ne sont plus disponibles : ils ont été retirés de votre sélection.`;
}
