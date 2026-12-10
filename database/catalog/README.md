# Catalogue data

Data of the 61 products selected in [docs/selection-produits.md](../../docs/selection-produits.md) (issue #96), read by
the import script `npm run catalog:import` (issue #97). One JSON file per brand.

Every value comes from the official page of the brand (composition, additives, analytical constituents, package sizes)
or from the product page of an allowed seller (prices, RG-04). Nothing is estimated: a value that the page does not
declare stays empty. The source and the date of each value are kept in the file (RG-08, RG-03).

## Format

Files are validated by `catalogFileSchema` (`api/src/validation/catalog.js`), in CI by `api/tests/catalog.test.js`.
A product has the fields of `POST /api/admin/products` (US-17, see [docs/api-contract.md](../../docs/api-contract.md)),
with names instead of ids, because ids only exist in the database.

```jsonc
{
  "brand": { "name": "Royal Canin", "websiteUrl": "https://www.royalcanin.com/fr" },
  "productLines": ["Size Health Nutrition"],
  "products": [
    {
      "slug": "royal-canin-mini-adult",          // made from the brand and the name, as the API does; identifies the product during the import
      "productLine": "Size Health Nutrition",    // one of "productLines"
      "name": "Mini Adult",
      "species": "Chien",
      "foodType": "Croquettes",
      "lifeStages": ["Adulte"],                  // names of database/init/02-reference-data.sql
      "bodySizes": ["Très petit", "Petit"],
      "specificNeeds": [],
      "grainFree": false,
      "verificationStatus": "unverified",        // "verified" once compared with the official page by an administrator
      "labelComposition": null,
      "ingredients": [{ "name": "Farine de blé", "percentage": null, "labelWording": "farine de blé" }],
      "constituents": [{ "code": "protein", "amount": 27 }],
      "additives": [
        { "name": "Vitamine A", "euCode": null, "category": "nutritional", "functionalGroup": null, "quantity": 15800, "unit": "UI/kg" }
      ],
      "packagings": [{ "netWeightG": 2000, "ean": null }],
      "sources": [{ "sourceType": "manufacturer_website", "url": "https://…", "consultedOn": "2026-12-09" }],
      "priceRecords": [
        { "netWeightG": 8000, "seller": "Truffaut", "priceType": "retailer", "price": 43.99, "recordedOn": "2026-12-10", "url": "https://…" }
      ]
    }
  ]
}
```

| Field | Rule |
|---|---|
| `ingredients` | In the order of the label. `labelWording` is the wording of the label; `name` is the normalised name of the ingredient reference list (see below) |
| `percentage` | Only when the percentage applies to the ingredient itself: `riz (14 %)`, `protéines de volaille déshydratées 31,0 % (dont de poulet 40,0 %)`. A percentage of a part of the ingredient (`poulet 13 % ; total volaille 21 %`, `comprend héxamétaphosphate de sodium 0,35 %`) is left in `labelWording` only. A percentage with 3 decimals (`0,026 %`) is also left in `labelWording`: the column accepts 2 decimals |
| `constituents` | Codes of the constituent reference list: `protein`, `fat`, `fibre`, `ash` (required, RG-10), `moisture`, `calcium`, `phosphorus`, `omega_3`, `omega_6`, `energy` (kcal/kg). Energy given in kcal/100 g is converted to kcal/kg. Other declared values (taurine, DHA, vitamins in the analysis…) have no constituent and are not kept |
| `additives` | Quantity per kg of food, with its unit (`UI/kg`, `mg/kg`, `µg/kg`, `g/kg`) |
| `packagings` | Package sizes listed on the official page, with the barcode when the page publishes it |
| `priceRecords` | One record per package size and seller, for a package size of the product. `priceType`: `direct` (shop of the brand), `retailer` |
| `labelComposition` | Empty: the composition is stored as the ordered list of ingredients with their label wording |

## Conventions

- **Ingredient names.** The name is the label wording without its percentage and without the precisions in brackets,
  with a capital letter: `huile d'algues Schizochytrium sp. (source de DHA)` → `Huile d'algues Schizochytrium sp.`.
  When two ingredients of a label would get the same name, the precision is kept: `Protéines de poulet (hydrolysées)`.
  Spelling variants of the same ingredient share one name (`huile de poissons` → `Huile de poisson`,
  `graisse de volailles` → `Graisse de volaille`, `levure` → `Levures`, `mannane-oligosaccharides` →
  `Mannan-oligosaccharides`). Different terms are not merged (`substances minérales`, `matières minérales`, `minéraux`).
- **Additives.** `euCode` is set when the label gives one code for the additive. When the label gives several codes
  (`Iode : 3b201, 3b202`), they stay in the name (`Iode (3b201, 3b202)`) and `euCode` is empty. `category` follows the
  heading of the label (`Additifs nutritionnels`…); without a heading, vitamins, trace elements and amino acids are
  nutritional additives, preservatives and antioxidants technological additives, flavourings sensory additives
  (Regulation (EC) No 1831/2003). `functionalGroup` is only set for technological and sensory additives
  (`antioxygènes`, `conservateurs`, `substances aromatiques`).
- **Life stages and sizes.** From the target dogs declared by the brand. Sizes by adult weight: `Très petit` up to 4 kg,
  `Petit` 5 to 10 kg, `Moyen` 11 to 25 kg, `Grand` 26 to 44 kg, `Géant` 45 kg and more. A recipe for all sizes has the
  5 sizes. A recipe for "large and giant breeds" or "25 kg and more" has `Grand` and `Géant`.
- **Specific needs.** Only when the brand presents the product for it: sterilised dogs, weight control, sensitive
  digestion.
- **Grain free.** `true` only when the brand states it ("sans céréales").
- **Product lines.** The commercial line of the brand (`Pro Plan`, `Science Plan`…). A brand without a named line in
  the selection gets `Gamme principale`.
- **Real Nature and Select Gold.** Brands of Maxi Zoo: the Maxi Zoo product page is the official page of the brand
  (source type `manufacturer_website`).
- **Prices.** Rules of section 7 of `selection-produits.md`: standard public price, single purchase, crossed-out price
  when a promotion is shown, no lots, sold by the seller itself. Addresses are kept without their query string.
- **Dates.** `consultedOn` is the date of the version of the page that was read; `recordedOn` the date the price was
  read.
