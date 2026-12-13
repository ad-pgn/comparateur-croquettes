import { formatDay, formatWeight, priceTypeLabel } from './prices';

/**
 * Product page of the public site (US-05, screen E3): what the page shows, from the product read from the API
 * (`GET /api/products/{slug}`). Only pure functions: they are unit tested. The values are calculated by the API
 * (price per kg RG-05, age of a price RG-06); the page only formats them.
 */

const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 3 });

/** Package size: « Sac de 4 kg », « Sac de 800 g ». */
export function packagingLabel(netWeightG) {
  return `Sac de ${formatWeight(netWeightG)}`;
}

/**
 * Composition of the label: the text typed in the back office, or the ingredients in the order of the label
 * (wording of the label, normalised name otherwise).
 *
 * @param {{ labelComposition: string | null, ingredients: { name: string, labelWording: string | null }[] }} product
 * @returns {string} Empty when nothing is known.
 */
export function compositionText(product) {
  if (product.labelComposition) {
    return product.labelComposition;
  }
  return product.ingredients.map((item) => item.labelWording || item.name).join(', ');
}

/** Value of an analytical constituent: « 26 % », « 3 937 kcal/kg ». */
export function constituentValue({ amount, unit }) {
  return `${decimal.format(amount)} ${unit}`;
}

/** Values shown for the constituents (US-08): as on the label, or on dry matter (RG-07). */
export const VALUE_BASES = [
  { value: 'asFed', label: 'Valeurs brutes' },
  { value: 'dryMatter', label: 'Matière sèche' },
];

/**
 * Rows of the table of the analytical constituents, in their display order. The moisture is always shown: when it
 * is not declared, the values on dry matter cannot be calculated (RG-07).
 *
 * On dry matter (US-08), each value is the one calculated by the API; without declared moisture, « Non calculable ».
 * The moisture keeps its value as fed: it is the basis of the calculation.
 *
 * @param {{ code: string, name: string, unit: string, amount: number, dryMatterAmount?: number | null }[]} constituents
 * @param {'asFed' | 'dryMatter'} [basis]
 * @returns {{ code: string, name: string, value: string, declared: boolean }[]} `declared` false: value greyed.
 */
export function constituentRows(constituents, basis = 'asFed') {
  const rows = constituents.map((item) => {
    if (basis === 'dryMatter' && item.code !== 'moisture') {
      const calculated = typeof item.dryMatterAmount === 'number';
      return {
        code: item.code,
        name: item.name,
        value: calculated ? constituentValue({ amount: item.dryMatterAmount, unit: item.unit }) : 'Non calculable',
        declared: calculated,
      };
    }
    return { code: item.code, name: item.name, value: constituentValue(item), declared: true };
  });
  if (!constituents.some((item) => item.code === 'moisture')) {
    // After the four mandatory constituents, as in the display order of the reference list.
    const index = rows.filter((row) => ['protein', 'fat', 'fibre', 'ash'].includes(row.code)).length;
    rows.splice(index, 0, { code: 'moisture', name: 'Humidité', value: 'Non déclarée', declared: false });
  }
  return rows;
}

/**
 * Explanation under the constituents shown on dry matter (RG-07).
 *
 * @param {{ code: string }[]} constituents
 */
export function dryMatterNote(constituents) {
  return constituents.some((item) => item.code === 'moisture')
    ? 'Valeur sur matière sèche = valeur brute × 100 ÷ (100 − humidité). L’humidité reste la valeur brute : elle sert au calcul.'
    : 'Humidité non déclarée sur l’étiquette : les valeurs sur matière sèche ne peuvent pas être calculées.';
}

/** Categories of additives (Regulation (EC) No 1831/2003), in the order of the labels. */
const ADDITIVE_CATEGORIES = [
  ['nutritional', 'Additifs nutritionnels'],
  ['technological', 'Additifs technologiques'],
  ['sensory', 'Additifs sensoriels'],
  ['zootechnical', 'Additifs zootechniques'],
  ['coccidiostats', 'Coccidiostatiques'],
];

/** An additive as on the label: « Fer (3b103) : 38 mg/kg », « Antioxygènes ». */
export function additiveText({ name, euCode, quantity, unit }) {
  const label = euCode ? `${name} (${euCode})` : name;
  if (quantity === null || quantity === undefined) {
    return label;
  }
  return `${label} : ${decimal.format(quantity)}${unit ? ` ${unit}` : ''}`;
}

/**
 * Additives grouped by category, as on the labels.
 *
 * @param {{ category: string }[]} additives
 * @returns {{ category: string, label: string, items: string[] }[]} Only the categories present.
 */
export function additiveGroups(additives) {
  return ADDITIVE_CATEGORIES.map(([category, label]) => ({
    category,
    label,
    items: additives.filter((item) => item.category === category).map(additiveText),
  })).filter((group) => group.items.length > 0);
}

/**
 * Price rows of the page: one per package size and seller, the package sizes from the smallest.
 *
 * @param {object[]} packagings
 */
export function priceRows(packagings) {
  return packagings.flatMap((packaging) =>
    packaging.prices.map((price) => ({
      key: `${packaging.netWeightG}-${price.seller.name}`,
      packaging: packagingLabel(packaging.netWeightG),
      ...price,
      // The usual case (a retailer) needs no explanation.
      priceTypeNote: price.priceType === 'retailer' ? null : priceTypeLabel(price.priceType),
      recordedOnLabel: formatDay(price.recordedOn),
    })),
  );
}

/** Package sizes without any price yet. */
export function packagingsWithoutPrice(packagings) {
  return packagings.filter((packaging) => packaging.prices.length === 0).map((item) => packagingLabel(item.netWeightG));
}

/** Host of an address, without `www.`: « royalcanin.com ». */
function host(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

/**
 * A data source, in French: « Site du fabricant (royalcanin.com), consulté le 17/10/2026 ».
 *
 * @param {{ sourceType: string, url: string | null, consultedOn: string }} source
 */
export function sourceText(source) {
  const names = {
    manufacturer_website: 'Site du fabricant',
    label: 'Étiquette du produit',
    open_pet_food_facts: 'Open Pet Food Facts',
  };
  const site = source.url && source.sourceType === 'manufacturer_website' ? host(source.url) : null;
  const name = names[source.sourceType] ?? source.sourceType;
  return `${site ? `${name} (${site})` : name}, consulté le ${formatDay(source.consultedOn)}`;
}

/** Source of Open Pet Food Facts, for the attribution required by the ODbL licence (RG-08). */
export function openPetFoodFactsSource(sources) {
  return sources.find((source) => source.sourceType === 'open_pet_food_facts') ?? null;
}

/** Lowest current price per kg of the product, or `null` without any price. */
export function lowestPricePerKg(packagings) {
  const values = packagings.flatMap((packaging) => packaging.prices.map((price) => price.pricePerKg));
  return values.length > 0 ? Math.min(...values) : null;
}

/** Description of the page for search engines (meta description, about 150 characters). */
export function metaDescription(product) {
  const targets = product.lifeStages.join(', ').toLowerCase();
  return (
    `${product.foodType} ${product.brand.name} ${product.name}` +
    `${targets ? ` (${targets})` : ''} : composition, constituants analytiques, additifs et prix au kilo, ` +
    'avec la source et la date de chaque information.'
  );
}

/**
 * Structured data of the page (schema.org `Product`), read by search engines. Neither rating nor review: the
 * application gives no score (RG-12).
 *
 * @param {object} product
 * @param {string} url Absolute address of the page.
 */
export function productJsonLd(product, url) {
  const prices = product.packagings.flatMap((packaging) => packaging.prices.map((price) => price.price));
  const gtin = product.packagings.find((packaging) => packaging.ean)?.ean;
  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: `${product.brand.name} ${product.name}`,
    brand: { '@type': 'Brand', name: product.brand.name },
    category: product.foodType,
    url,
    ...(gtin ? { gtin } : {}),
    ...(prices.length > 0
      ? {
          offers: {
            '@type': 'AggregateOffer',
            priceCurrency: 'EUR',
            lowPrice: Math.min(...prices),
            highPrice: Math.max(...prices),
            offerCount: prices.length,
          },
        }
      : {}),
  };
}
