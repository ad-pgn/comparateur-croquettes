import { describe, expect, it } from 'vitest';
import {
  additiveGroups,
  additiveText,
  compositionText,
  constituentRows,
  dryMatterNote,
  lowestPricePerKg,
  metaDescription,
  openPetFoodFactsSource,
  packagingLabel,
  packagingsWithoutPrice,
  priceRows,
  productJsonLd,
  sourceText,
} from '../src/lib/product-page.js';

/** Published product as `GET /api/products/{slug}` returns it. */
const product = {
  slug: 'royal-canin-maxi-adult',
  name: 'Maxi Adult',
  foodType: 'Croquettes',
  brand: { name: 'Royal Canin', slug: 'royal-canin' },
  productLine: { name: 'Size Health Nutrition', slug: 'size-health-nutrition' },
  lifeStages: ['Adulte'],
  bodySizes: ['Grand'],
  labelComposition: null,
  ingredients: [
    {
      name: 'Protéines de volaille déshydratées',
      percentage: null,
      labelWording: 'protéines de volaille déshydratées',
    },
    { name: 'Riz', percentage: 14, labelWording: 'riz (14 %)' },
    { name: 'Maïs', percentage: null, labelWording: null },
  ],
  constituents: [
    { code: 'protein', name: 'Protéines brutes', unit: '%', amount: 26 },
    { code: 'fat', name: 'Matières grasses brutes', unit: '%', amount: 17 },
    { code: 'fibre', name: 'Cellulose brute', unit: '%', amount: 1.3 },
    { code: 'ash', name: 'Cendres brutes', unit: '%', amount: 7.5 },
    { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg', amount: 3937 },
  ],
  packagings: [
    { netWeightG: 4000, ean: null, prices: [] },
    {
      netWeightG: 15000,
      ean: '3182550846127',
      prices: [
        {
          seller: { name: 'Royal Canin' },
          price: 68.99,
          priceType: 'direct',
          recordedOn: '2026-03-17',
          url: 'https://www.royalcanin.com/fr/maxi-adult',
          pricePerKg: 4.6,
          isOutdated: true,
        },
      ],
    },
    {
      netWeightG: 10000,
      ean: null,
      prices: [
        {
          seller: { name: 'Zooplus' },
          price: 50.99,
          priceType: 'retailer',
          recordedOn: '2026-10-17',
          url: 'https://www.zooplus.fr/maxi-adult',
          pricePerKg: 5.1,
          isOutdated: false,
        },
      ],
    },
  ],
};

// French numbers: a narrow no-break space separates the thousands (« 3 937 »).
describe('Product page (US-05)', () => {
  it('shows the composition of the label, from the text or from the ingredients in their order', () => {
    expect(compositionText(product)).toBe('protéines de volaille déshydratées, riz (14 %), Maïs');
    expect(compositionText({ ...product, labelComposition: 'volaille, riz' })).toBe('volaille, riz');
    expect(compositionText({ ...product, ingredients: [] })).toBe('');
  });

  it('always shows the moisture as fed, « Non déclarée » when it is missing (RG-07)', () => {
    expect(constituentRows(product.constituents).map((row) => [row.name, row.value])).toEqual([
      ['Protéines brutes', '26 %'],
      ['Matières grasses brutes', '17 %'],
      ['Cellulose brute', '1,3 %'],
      ['Cendres brutes', '7,5 %'],
      ['Humidité', 'Non déclarée'],
      ['Énergie métabolisable', '3\u202f937 kcal/kg'],
    ]);
    const declared = [...product.constituents, { code: 'moisture', name: 'Humidité', unit: '%', amount: 8 }];
    expect(constituentRows(declared).filter((row) => row.code === 'moisture')).toEqual([
      { code: 'moisture', name: 'Humidité', value: '8 %', declared: true },
    ]);
  });

  it('shows the values on dry matter given by the API, without the moisture row (US-08, RG-07)', () => {
    const withMoisture = [
      { code: 'protein', name: 'Protéines brutes', unit: '%', amount: 26, dryMatterAmount: 28.26 },
      { code: 'moisture', name: 'Humidité', unit: '%', amount: 8, dryMatterAmount: null },
      { code: 'energy', name: 'Énergie métabolisable', unit: 'kcal/kg', amount: 3724, dryMatterAmount: 4048 },
    ];
    expect(constituentRows(withMoisture, 'dryMatter').map((row) => [row.name, row.value, row.declared])).toEqual([
      ['Protéines brutes', '28,26 %', true],
      // Dry matter is what remains without the water: no moisture row; the note gives the moisture taken away.
      ['Énergie métabolisable', '4\u202f048 kcal/kg', true],
    ]);
    expect(dryMatterNote(withMoisture)).toBe(
      'Valeurs recalculées sans l’eau : humidité de 8 % retirée (valeur brute × 100 ÷ 92).',
    );
    expect(dryMatterNote([{ code: 'moisture', amount: 8.3 }])).toBe(
      'Valeurs recalculées sans l’eau : humidité de 8,3 % retirée (valeur brute × 100 ÷ 91,7).',
    );

    const withoutMoisture = product.constituents.map((item) => ({ ...item, dryMatterAmount: null }));
    // Without declared moisture: « Non calculable », and no « Non déclarée » row either.
    expect(constituentRows(withoutMoisture, 'dryMatter').map((row) => [row.code, row.value, row.declared])).toEqual([
      ['protein', 'Non calculable', false],
      ['fat', 'Non calculable', false],
      ['fibre', 'Non calculable', false],
      ['ash', 'Non calculable', false],
      ['energy', 'Non calculable', false],
    ]);
    expect(dryMatterNote(withoutMoisture)).toMatch(/^Humidité non déclarée/);
  });

  it('groups the additives by category, as on the labels', () => {
    expect(additiveText({ name: 'Fer', euCode: '3b103', quantity: 33, unit: 'mg/kg' })).toBe('Fer (3b103) : 33 mg/kg');
    expect(additiveText({ name: 'Antioxygènes', euCode: null, quantity: null, unit: null })).toBe('Antioxygènes');
    expect(
      additiveGroups([
        { name: 'Antioxygènes', euCode: null, category: 'technological', quantity: null, unit: null },
        { name: 'Vitamine A', euCode: null, category: 'nutritional', quantity: 15800, unit: 'UI/kg' },
      ]),
    ).toEqual([
      { category: 'nutritional', label: 'Additifs nutritionnels', items: ['Vitamine A : 15\u202f800 UI/kg'] },
      { category: 'technological', label: 'Additifs technologiques', items: ['Antioxygènes'] },
    ]);
  });

  it('lists one row per current price, with its source, its date and its age (RG-05, RG-06)', () => {
    expect(packagingLabel(800)).toBe('Sac de 800 g');
    const rows = priceRows(product.packagings);
    expect(
      rows.map((row) => [row.packaging, row.seller.name, row.priceTypeNote, row.recordedOnLabel, row.isOutdated]),
    ).toEqual([
      ['Sac de 15 kg', 'Royal Canin', 'Vente directe de la marque', '17/03/2026', true],
      ['Sac de 10 kg', 'Zooplus', null, '17/10/2026', false],
    ]);
    expect(packagingsWithoutPrice(product.packagings)).toEqual(['Sac de 4 kg']);
    expect(lowestPricePerKg(product.packagings)).toBe(4.6);
    expect(lowestPricePerKg([])).toBeNull();
  });

  it('names each source with its date, and finds the source of Open Pet Food Facts (RG-08)', () => {
    const manufacturer = {
      sourceType: 'manufacturer_website',
      url: 'https://www.royalcanin.com/fr/dogs/products/maxi-adult',
      consultedOn: '2026-10-17',
      externalId: null,
    };
    const opff = {
      sourceType: 'open_pet_food_facts',
      url: 'https://world.openpetfoodfacts.org/product/3182550846127',
      consultedOn: '2026-12-10',
      externalId: '3182550846127',
    };
    expect(sourceText(manufacturer)).toBe('Site du fabricant (royalcanin.com), consulté le 17/10/2026');
    expect(sourceText({ ...manufacturer, sourceType: 'label', url: null })).toBe(
      'Étiquette du produit, consulté le 17/10/2026',
    );
    expect(sourceText(opff)).toBe('Open Pet Food Facts, consulté le 10/12/2026');
    expect(openPetFoodFactsSource([manufacturer, opff])).toBe(opff);
    expect(openPetFoodFactsSource([manufacturer])).toBeNull();
  });

  it('describes the page for search engines, without any rating (RG-12)', () => {
    expect(metaDescription(product)).toBe(
      'Croquettes Royal Canin Maxi Adult (adulte) : composition, constituants analytiques, additifs et prix au kilo, avec la source et la date de chaque information.',
    );
    const jsonLd = productJsonLd(product, 'https://exemple.fr/croquettes/royal-canin-maxi-adult');
    expect(jsonLd).toEqual({
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: 'Royal Canin Maxi Adult',
      brand: { '@type': 'Brand', name: 'Royal Canin' },
      category: 'Croquettes',
      url: 'https://exemple.fr/croquettes/royal-canin-maxi-adult',
      gtin: '3182550846127',
      offers: { '@type': 'AggregateOffer', priceCurrency: 'EUR', lowPrice: 50.99, highPrice: 68.99, offerCount: 2 },
    });
    expect(JSON.stringify(jsonLd)).not.toMatch(/rating|review/i);
  });
});
