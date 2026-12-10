# Data import from Open Pet Food Facts

> Status: validated during the design phase (issue #7). Implemented: the `opff_imports` collection, its validator, its
> indexes and the `ImportRepository` (issue #61, see `database/mongo-init/`); the import flow (US-20, issue #32): API
> (`OpenPetFoodFactsClient`, `mapImport()`, `ImportService`) and back-office pages (`/back-office/imports`, screen E9).

## 1. Purpose

Product data comes from two sources:

1. **Official labels** (manufacturer websites, packaging): the main source, entered manually in the back office.
2. **Open Pet Food Facts**: a collaborative open database, used to **pre-fill** a product from its barcode.

Every product, whatever its source, must be checked against the official label before publication (RG-10).

## 2. Role of MongoDB

**Decision: MongoDB stores the raw responses of the Open Pet Food Facts API.** The relational database (MySQL) only contains reference data checked by an administrator.

Reasons:

- API responses are large, nested documents (about 150 fields for one product) whose structure changes between API versions: a document database without a fixed schema fits this data.
- Traceability: what Open Pet Food Facts said about a product, and when, is kept (RG-08, RG-19).
- Fewer API calls: if the mapping is improved, it can be run again on stored responses without calling the API (strict rate limits, see below).
- Clear separation between raw, unverified external data (MongoDB) and verified reference data (MySQL).

Rejected alternatives:

| Alternative | Reason |
|---|---|
| JSON column in MySQL | Technically possible and simpler for a small project; rejected to keep raw external data separate from reference data, and because the project must also demonstrate NoSQL data access components |
| MongoDB for an audit log of admin changes | Valid use, but not related to the data problem of the project |
| Mongoose | Its purpose is to enforce a schema on documents, which goes against storing raw documents; input validation is already handled by Zod |

Data access uses the **official MongoDB Node.js driver**, wrapped in an `ImportRepository` class.

## 3. Open Pet Food Facts API: facts from the documentation

| Topic | Rule |
|---|---|
| Base URL | `https://world.openpetfoodfacts.org` (same API as Open Food Facts) |
| Version | API v3 (v2 is deprecated). The sub-version is **pinned in the URL** because the product schema changes frequently (for example, a new nutrition facts structure in v3.5). Pinned version: **v3.5** |
| Endpoint | `GET /api/v3.5/product/{barcode}` |
| Identification | A custom `User-Agent` is mandatory, with a contact: `comparateur-croquettes/0.1.0 (https://github.com/ad-pgn/comparateur-croquettes)` (the repository, rather than a personal email address); read operations need no other authentication |
| Product type | Without `product_type`, a barcode unknown to Open Pet Food Facts and a product of another Open Food Facts database (food, cosmetics…) both answer 404, with a different `result.id`: `product_not_found` or `product_found_with_a_different_product_type`. With `product_type=all`, the second case answers a 302 redirection to the other database. Decision: no `product_type`, and no redirection followed (checked on 10 December 2026) |
| Rate limits | 15 product reads per minute per IP address; 10 searches per minute; exceeding them may lead to an IP ban. Bulk needs (more than a few hundred products) must use the data exports instead |
| Data quality | No guarantee of accuracy or completeness; the user assumes the risk |
| Licences | Database: ODbL. Individual contents: Database Contents License. Images: CC BY-SA (may contain copyrighted elements) |

Product images are **not imported** (decision: no product photos in the application).

## 4. Data quality observed

A real response (barcode `3182550846127`, a Royal Canin dry food sold in France, retrieved in October 2026 with API v3) shows:

- completeness of 35 %;
- no ingredient list and no nutrition facts; the product states include `nutrition-facts-to-be-completed` and `ingredients-to-be-completed`;
- product name only available in the French field (`product_name_fr`), while the main language of the record is Spanish;
- last modification in October 2022.

On product web pages, the percentages shown next to analytical constituents are often **category averages** ("compared to: dog food"), not the values of the product itself.

Three dog foods retrieved in December 2026 with API v3.5 confirm it (recorded in `api/tests/fixtures/opff/`):

- Ultima Spécial Mini Senior (dry food, completeness 57.5 %): the ingredient list was read automatically from a photo
  and contains errors (« RÉ LES ALIMENT COMPLET », « huile de pisson »), with the English text of the bag appended; no
  quantity; the nutrition facts give 2.7 % protein and 103 kJ per 100 g, impossible for a dry food.
- Real Nature True Country (wet food, 800 g, completeness 78.8 %): a clean ingredient list, but 1.25 % protein for
  74 % moisture, far below the usual values of a wet food; the crude fibre and ash are kept with the unit `%`.
- The analytical constituents of pet food have no stable structure: some are known nutrients (`proteins`, `fat`,
  `crude-fibre`), others stay unknown (`unknown_nutrients_tags`: `cendres-brutes`, `eau`).

Consequences:

- Open Pet Food Facts mainly provides **identification data** (barcode, name, brand, quantity), sometimes the ingredient list, and rarely analytical constituents.
- **Manual entry from official labels remains the main source of product data.**
- Imported products are always created as `draft` and `unverified` (RG-19).

## 5. Import flow

```mermaid
sequenceDiagram
    actor Admin as Administrator
    participant BO as Back office (Next.js)
    participant API as Express API
    participant OPFF as Open Pet Food Facts API
    participant Mongo as MongoDB
    participant MySQL as MySQL

    Admin->>BO: Enter a barcode
    BO->>API: POST /api/admin/imports {barcode}
    API->>API: Validate format (8 to 14 digits) and check digit
    API->>MySQL: Is the barcode already used by a package size?
    alt Barcode already used
        API-->>BO: 409 Conflict
    end
    API->>OPFF: GET /api/v3.x/product/{barcode} (User-Agent, timeout)
    alt Not found, unavailable or rate limited
        API-->>BO: Explicit error, nothing created
    end
    API->>API: Check product_type = petfood
    API->>Mongo: Store raw response (status: pending)
    API->>API: Map raw data to a pre-filled product proposal
    API-->>BO: Pre-filled form + data quality indicators
    Admin->>BO: Complete required fields (product line, species, food type) and save
    BO->>API: POST /api/admin/products {product, importId}
    API->>MySQL: Transaction: product (draft, unverified), package size, data source
    API->>Mongo: Link import to product (status: mapped)
    API-->>BO: 201 Created
```

In the back office, « Imports » opens screen E9 (`/back-office/imports`): the administrator types the barcode, reads the
data received with their quality indicators and the ODbL attribution, then opens the product form filled with them
(`/back-office/imports/{id}`). This address makes the proposal again from the stored response, so the form can be
reloaded without calling the API. The checkbox « Données vérifiées » stays unchecked and disabled there (RG-19).

The administrator can also discard the proposal: `PATCH /api/admin/imports/{id}` with `{ "status": "rejected" }`.
`GET /api/admin/imports/{id}` makes the proposal again from the stored response, without calling the API.

MySQL and MongoDB share no transaction. The product is created first; if the import cannot be linked afterwards
(MongoDB unavailable), the product is kept and the error is logged on the server. The import then stays `pending`,
and its barcode, saved on the package size, prevents a second import of the same product.

The product cannot be created automatically: `product.product_line_id`, `species_id` and `food_type_id` are mandatory, and Open Pet Food Facts does not know the product lines of the catalogue. An administrator must at least choose the product line before saving.

## 6. MongoDB document structure

Collection: `opff_imports`. One document per successful API call (history is kept).

```json
{
  "_id": "ObjectId",
  "barcode": "3182550846127",
  "apiVersion": "v3.x",
  "requestUrl": "https://world.openpetfoodfacts.org/api/v3.x/product/3182550846127",
  "fetchedAt": "ISODate",
  "status": "pending",
  "productId": null,
  "mappedAt": null,
  "payload": { "raw API response": "stored as received" }
}
```

| Field | Description |
|---|---|
| `barcode` | Barcode requested (8 to 14 digits) |
| `apiVersion` | Pinned API sub-version used |
| `requestUrl` | Exact URL called |
| `fetchedAt` | Date and time of the call |
| `status` | `pending` (not yet saved as a product), `mapped` (product created), `rejected` (discarded by the administrator) |
| `productId` | `product.product_id` in MySQL once mapped |
| `mappedAt` | Date and time of the mapping |
| `payload` | Raw API response, unchanged |

Database-level validation: a MongoDB `$jsonSchema` validator on the collection checks the metadata fields (barcode pattern, required dates, allowed status values, no unknown field; a `mapped` import must have a `productId` and a `mappedAt` date, the other statuses must not). The payload itself is not validated, on purpose. Script: `database/mongo-init/02-opff-imports.js`.

Access: the API connects with an application user whose role only allows reading and writing the documents of
`opff_imports` (`find`, `insert`, `update`, `remove`). It cannot create or drop a collection, change the validator or
the indexes, or manage users (`database/mongo-init/01-app-user.js`).

Indexes:

| Index | Query |
|---|---|
| `{ barcode: 1, fetchedAt: -1 }` | Latest import of a barcode |
| `{ status: 1 }` | Pending imports in the back office |

## 7. Field mapping

Verified on real API v3.5 responses (US-20). The mapping is a pure function, `mapImport()` (`api/src/mappers/openPetFoodFacts.js`): it can be run again on stored responses.

| Open Pet Food Facts field | Target | Rule |
|---|---|---|
| `code` | `packaging.ean`, `data_source.external_id` | Barcode as text |
| `product_type` | — | Must be `petfood`, otherwise the import is refused |
| `product_name_fr`, then `product_name` | `product.name` | French field first, generic field as fallback |
| `brands` | Brand proposed in the form (`brandId`) | Each brand of the comma-separated list is compared with the existing brands by slug (`última` = Ultima); never created automatically. The product line is always chosen by the administrator |
| `product_quantity` + `product_quantity_unit` | `packaging.net_weight_g` | Converted to grams (`kg` × 1000); empty if missing or not a weight, never guessed |
| `ingredients_text_fr`, then `ingredients_text` | `product.label_composition` | To be checked against the label (text often read from a photo) |
| `categories_tags` | `species_id`, `food_type_id` (proposals) | `en:dog-food` or `en:dry-dog-food` → Chien; `en:dry-dog-food` or `en:dry-pet-food` → Croquettes; otherwise empty. Final choice by the administrator |
| `countries_tags` | — | Shown as an indication for RG-01 (not a proof) |
| `completeness`, `states_tags` | — | Shown to the administrator: completeness in %, ingredients and nutrition facts completed or not |
| `last_modified_t` | — | Shown to the administrator (Unix timestamp converted to a date) |
| Nutrition facts (`nutrition.aggregated_set`) | — | **Not imported** (decision of US-20): the values observed were wrong (section 4); the analytical constituents are typed from the official label |
| Additives (`additives_tags`) | — | **Not imported**: E numbers only, without the quantities of the label |
| Images | — | Not imported |

On save, a `data_source` row is created: `source_type = open_pet_food_facts`, `external_id` = barcode, `consulted_on` = import date, `url` = product page.

## 8. Error handling

| Situation | Response of the API | Response to the administrator |
|---|---|---|
| Invalid format or check digit | 400 `VALIDATION_ERROR` | Validation error, no API call |
| Barcode already used by a package size (also written with or without leading zeros) | 409 `BARCODE_ALREADY_USED` | Conflict, no API call |
| Product not found (404 `product_not_found`) | 404 `UNKNOWN_BARCODE` | "Unknown barcode", nothing created |
| Product of another database (404 `product_found_with_a_different_product_type`), or `product_type` other than `petfood` | 422 `NOT_PET_FOOD` | "Not a pet food product", nothing created |
| No answer within `OPFF_TIMEOUT_MS` (10 s) | 504 `OPFF_TIMEOUT` | "Service unavailable, try again later", nothing created |
| Network error, server error, redirection, body that is not JSON | 502 `OPFF_UNAVAILABLE` | "Service unavailable, try again later", nothing created |
| Rate limit reached (HTTP 429 or 503), or more than 10 calls in the last minute from the API | 503 `OPFF_RATE_LIMITED` | "Too many requests, try again later", nothing created |

The API keeps its own limit of 10 calls per minute (in memory, for the single instance of the API), below the 15 reads
per minute allowed by Open Pet Food Facts: a call beyond it is refused without sending any request.

## 9. Licence obligations

- **Attribution**: pages showing data from Open Pet Food Facts mention the source and the ODbL licence (US-22, RG-08).
- **Share-alike**: if a database derived from Open Pet Food Facts data is made public, it must be released under the ODbL.
- **Images**: not imported, which avoids the rights attached to packaging visuals.
- The terms of use and the API usage form of Open Food Facts are to be read and completed before production use.

## 10. Testing

- The API is never called by automated tests: recorded responses (fixtures) are used instead, in
  `api/tests/fixtures/opff/` (six real responses retrieved on 10 December 2026, see their README).
- Unit tests (`api/tests/imports.test.js`): barcode check digit and writings, quantity conversion, field mapping, error
  mapping (unknown, other type, rate limit, server error, timeout), limit of 10 calls per minute, `ImportService` with
  test doubles.
- Integration tests: `ImportRepository` against the MongoDB database (`imports.test.js`), and the whole flow with MySQL
  and MongoDB, Open Pet Food Facts being replaced by the recorded responses (`opff-import.test.js`).
