# Recorded responses of Open Pet Food Facts

Raw responses of `GET https://world.openpetfoodfacts.org/api/v3.5/product/{barcode}` (pinned sub-version, without
`product_type`), retrieved on 10 December 2026 and kept exactly as received. The automated tests read them instead of
calling the API (docs/data-import.md, section 10).

| File                                     | HTTP status | Case                                                                               |
| ---------------------------------------- | ----------- | ---------------------------------------------------------------------------------- |
| `petfood-royal-canin-3182550846127.json` | 200         | Pet food, poor data: no ingredients, name only in the French field, 17 kg          |
| `petfood-ultima-3700260215691.json`      | 200         | Dry dog food: ingredients read from a photo (errors), no quantity, brand `última`  |
| `petfood-real-nature-4047777108689.json` | 200         | Wet dog food: ingredients, 800 g, analytical constituents with wrong values        |
| `food-2000000000008.json`                | 200         | Product of Open Food Facts (`product_type` = `food`), read with `product_type=all` |
| `not-found-3999999999990.json`           | 404         | Unknown barcode (`product_not_found`)                                              |
| `other-product-type-3017620422003.json`  | 404         | Product of another database (`product_found_with_a_different_product_type`)        |

Data from Open Pet Food Facts and Open Food Facts, available under the
[Open Database License (ODbL)](https://opendatacommons.org/licenses/odbl/1-0/).
