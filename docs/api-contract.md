# REST API contract

> Status: designed during the design phase (issue #8). Implementation in progress: `GET /api/health`, the error format, input validation, the `Origin` check, the session and access-control middlewares, rate limiting, registration, login, logout, `GET /api/auth/me`, password reset, the access check of the back office (`/api/admin`), the pagination of lists, the reference lists, the brands and product lines, the complete products and their status, the sellers and the price records of the back office are implemented so far (issues #60, #61, #76, #77, #21, #79, #22, #80, #36, #27, #94, #30, #28, #29, #33 and #31).
> An OpenAPI specification will be written alongside the code during development.

## 1. General conventions

| Topic | Convention |
|---|---|
| Base path | `/api` (same origin as the web application, see `docs/architecture.md`) |
| Versioning | No version in the URL: the API has a single client, deployed together with it |
| Format | JSON (`Content-Type: application/json`), UTF-8 |
| Paths | Plural nouns, `kebab-case` (`/api/product-lines`) |
| JSON fields | `camelCase` (`netWeightG`, `pricePerKg`); database columns stay in `snake_case` |
| Public identifiers | Slugs for pages indexed by search engines (`/api/products/{slug}`); numeric ids elsewhere |
| Dates | ISO 8601, UTC (`2026-10-05T14:30:00Z`); dates without time as `2026-10-05` |
| Decimal values | JSON numbers (prices rounded to 2 decimals) |
| Authentication | Session cookie `cc_session` (`HttpOnly`, `SameSite=Lax`, `Secure` in production; see `docs/architecture.md`, section 4). Protected routes answer 401 `UNAUTHORIZED` without session and 403 `FORBIDDEN` with an insufficient role |
| Access levels | **Public**, **Member** (logged-in user), **Admin** |

## 2. Responses

### Success

A single resource:

```json
{ "data": { "id": 12, "name": "Adult Large Breed" } }
```

A list, with pagination metadata:

```json
{
  "data": [ { "id": 12, "name": "Adult Large Breed" } ],
  "meta": { "page": 1, "pageSize": 20, "totalItems": 43, "totalPages": 3 }
}
```

### Errors

Errors follow the **Problem Details** standard (RFC 9457), content type `application/problem+json`, with two extension fields: a machine-readable `code` and, for validation errors, the list of invalid fields.

```json
{
  "type": "about:blank",
  "title": "Validation failed",
  "status": 400,
  "code": "VALIDATION_ERROR",
  "detail": "Some fields are invalid.",
  "errors": [
    { "field": "email", "message": "Must be a valid email address." },
    { "field": "password", "message": "Must contain at least 12 characters." }
  ]
}
```

No stack trace, SQL message or internal detail is ever returned.

### Status codes

| Code | Use |
|---|---|
| 200 OK | Successful read or update |
| 201 Created | Resource created (with a `Location` header) |
| 204 No Content | Successful deletion or action without content |
| 400 Bad Request | Invalid input (malformed JSON, invalid field, invalid query parameter) |
| 401 Unauthorized | Not authenticated |
| 403 Forbidden | Authenticated but not allowed (role), or rejected `Origin` header |
| 404 Not Found | Resource not found (also returned for unpublished products on public routes) |
| 409 Conflict | Uniqueness violation, resource in use, concurrent modification (`VERSION_CONFLICT`), limit of saved searches reached (`SAVED_SEARCH_LIMIT`) |
| 413 Content Too Large | Request body above the size limit (`PAYLOAD_TOO_LARGE`, 100 kB by default) |
| 422 Unprocessable Content | Valid input breaking a business rule that cannot be checked by validation alone (e.g. publication conditions, RG-10) |
| 429 Too Many Requests | Rate limit reached (code `TOO_MANY_REQUESTS`); the `Retry-After` header gives the number of seconds to wait |
| 500 Internal Server Error | Unexpected error |
| 502 / 503 / 504 | External service error (Open Pet Food Facts import) |

## 3. Pagination, sorting and filtering

### Pagination

Page-based: `?page=2&pageSize=20`. Default page size 20, maximum 50.
A page after the last one returns an empty `data` list with the real totals; an empty list has `totalPages: 0`.
A repeated parameter (`?page=1&page=2`) is invalid (400).
Page numbers fit the user interface (numbered pages) and give shareable URLs; cursor-based pagination is not needed for a catalogue of this size.

### Sorting

`?sort=<field>`; a leading `-` means descending order. Each list declares the fields it can be sorted by; any other value returns 400. Items with the same value are then ordered by id, so that the order stays the same from one page to the next.

| Value | Order |
|---|---|
| `name` (default) | Product name |
| `pricePerKg`, `-pricePerKg` | Lowest recorded price per kg; products without price come last (US-04) |
| `<constituent code>`, `-<constituent code>` | Value of an analytical constituent, e.g. `-protein`; products without this value come last. Implemented: `protein` (US-04) |

### Product filters (`GET /api/products`)

| Parameter | Example | Meaning |
|---|---|---|
| `q` | `q=royal adult` | Every word is found in the name of the product, of its product line or of its brand, ignoring case and accents (at least 2 characters, at most 100; empty = no search) |
| `brand` | `brand=3,7` | Brand ids (any of) |
| `productLine` | `productLine=12` | Product line ids (any of) |
| `lifeStage` | `lifeStage=2` | Life stage ids (any of) |
| `bodySize` | `bodySize=4` | Size ids (any of) |
| `need` | `need=1,5` | Specific need ids (all of) |
| `grainFree` | `grainFree=true` | Grain-free claim |
| `range` | `range=protein:25:30&range=fat::15` | Constituent value range `<code>:<min>:<max>` (empty bound = unbounded, bounds included), repeatable once per constituent; codes `protein`, `fat`, `fibre`, `ash`, `moisture` |
| `excludeIngredients` | `excludeIngredients=8,41` | Products containing none of these ingredients (RG-14) |
| `excludeAdditives` | `excludeAdditives=3` | Products containing none of these additives |
| `excludeFunctionalGroups` | `excludeFunctionalGroups=colorants,conservateurs` | Products containing no additive of these groups (names of the groups in the reference list of additives, at most 10) |
| `maxPricePerKg` | `maxPricePerKg=8.5` | Lowest current price per kg at most this value; products without price are left out |

All filters are combined with AND (a brand and a product line chosen together keep the products of that product line). Ids are separated by commas; a repeated parameter (`?brand=1&brand=2`), an unknown or invalid parameter returns 400. Filters implemented with US-02, exclusions with US-03: they rely on the normalised lists of the products, not on the text of the label (RG-14).

## 4. Endpoints

### Health

| Method | Path | Access | Description | Responses |
|---|---|---|---|---|
| GET | `/api/health` | Public | Service status and status of each dependency (deployment checks): 200 if every check passes, 503 if at least one is down | 200, 503 |

```json
{ "data": { "status": "error", "checks": { "mysql": "up", "mongodb": "down" } } }
```

Checks: `mysql` (a query with the application user) and `mongodb` (a ping). A check that does not answer within 3 seconds is reported as `down`, so an unreachable database never blocks the response. The response never contains connection details or error messages.

### Catalogue (public)

| Method | Path | Access | Description | Responses | Story |
|---|---|---|---|---|---|
| GET | `/api/products` | Public | Published products: search, filters, sorting, pagination | 200, 400 | US-01 to US-04 |
| GET | `/api/products/{slug}` | Public | Published product detail, with prices, price history, sources and dry matter values | 200, 404 | US-05, US-C3, US-08 |
| GET | `/api/products/compare?ids=12,15,21` | Public | 2 to 4 published products, aligned for comparison, with as-fed and dry matter values | 200, 400 | US-07, US-08 |
| GET | `/api/brands` | Public | Brands having published products | 200 | US-02 |
| GET | `/api/product-lines?brand=3` | Public | Product lines (optionally of a brand) | 200 | US-02 |
| GET | `/api/life-stages` | Public | Life stages | 200 | US-02 |
| GET | `/api/body-sizes` | Public | Sizes | 200 | US-02 |
| GET | `/api/specific-needs` | Public | Specific needs | 200 | US-02 |
| GET | `/api/constituents` | Public | Constituents (code, name, unit, display order) | 200 | US-02, US-07 |
| GET | `/api/ingredients?q=poul` | Public | Ingredients of published products for the exclusion filter: search (`q`, at least 2 characters, names starting with the text first) or names of ids (`ids=8,41`), 20 at most | 200, 400 | US-03 |
| GET | `/api/additives?q=E1` | Public | Additives of published products for the exclusion filter, by name or EU code (`q`), or by `ids`; `id`, `name`, `euCode`, 20 at most | 200, 400 | US-03 |

Calculated values (price per kg, dry matter values, outdated price flag) are computed by the API; the web application contains no business logic.

### Authentication

| Method | Path | Access | Description | Responses | Story |
|---|---|---|---|---|---|
| POST | `/api/auth/register` | Public | Create a member account and log it in. Body: `email`, `password` (RG-15), `privacyAccepted: true`. Returns the account (`id`, `email`, `role`), `Location: /api/auth/me` | 201, 400, 403, 409, 429 | US-09 |
| POST | `/api/auth/login` | Public | Log in (new session id). Body: `email`, `password`. Returns the account (`id`, `email`, `role`) | 200, 400, 401, 403, 429 | US-10 |
| POST | `/api/auth/logout` | Member | Log out (session deleted, cookie cleared) | 204, 401, 403 | US-10 |
| GET | `/api/auth/me` | Public | Current user (`id`, `email`, `role`), or 401 if not logged in; a session whose account no longer exists is closed | 200, 401 | US-09, US-10 |
| POST | `/api/auth/password-reset` | Public | Request a reset link. Body: `email`. Always 202 without content, at once, whether the email address exists or not | 202, 400, 403, 429 | US-25 |
| POST | `/api/auth/password-reset/verify` | Public | Check a reset link when its page opens, without using it up. Body: `token` | 204, 400, 403, 429 | US-25 |
| POST | `/api/auth/password-reset/confirm` | Public | Set a new password with a valid token. Body: `token`, `password` (RG-15). All sessions of the member are revoked | 204, 400, 403, 429 | US-25 |

Registration: the email address is stored trimmed and in lower case; an address already used, whatever its case, returns 409 with the code `EMAIL_ALREADY_USED`. Any other field (e.g. `role`) is refused with 400: an administrator is never created by registration (RG-15).
Login errors always return the same generic message, whether the email address exists or not: 401 with the code `INVALID_CREDENTIALS`. A hash is checked in both cases, so that the response time does not reveal it either. The password typed at login is not checked against RG-15 (an older password may not meet it); a hash made with older settings is replaced at login.
A password reset request always returns 202, whether or not an account exists for the address; the token and the
email are handled after the response, so that the response time does not reveal it either. The email contains the
link `{APP_ORIGIN}/nouveau-mot-de-passe#jeton={token}`: the token (256 random bits) is after `#`, a part of the address
that browsers never send to a server or in the `Referer` header; only its SHA-256 hash is stored, valid 1 hour, and a
new request deletes the unused previous tokens. An expired, used, unknown or malformed token returns 400 with the code
`INVALID_RESET_TOKEN`; the token is marked as used, the password replaced and the other tokens deleted in one
transaction.

### Member area

| Method | Path | Access | Description | Responses | Story |
|---|---|---|---|---|---|
| GET | `/api/me/favorites` | Member | Favourite products | 200, 401 | US-11 |
| PUT | `/api/me/favorites/{productId}` | Member | Add a favourite (idempotent: adding twice changes nothing) | 204, 401, 404 | US-11 |
| DELETE | `/api/me/favorites/{productId}` | Member | Remove a favourite | 204, 401 | US-11 |
| GET | `/api/me/comparisons` | Member | Saved comparisons with their products, archived products flagged as withdrawn | 200, 401 | US-13 |
| POST | `/api/me/comparisons` | Member | Save a comparison (`name`, 2 to 4 `productIds`) | 201, 400, 401 | US-12 |
| DELETE | `/api/me/comparisons/{id}` | Member | Delete a saved comparison | 204, 401, 404 | US-13 |
| GET | `/api/me/searches` | Member | Saved searches, with their criteria | 200, 401 | US-C1 |
| POST | `/api/me/searches` | Member | Save a search (`name`, `criteria` of `GET /api/products`), 20 at most | 201, 400, 401, 409 | US-C1 |
| DELETE | `/api/me/searches/{id}` | Member | Delete a saved search | 204, 401, 404 | US-C1 |
| GET | `/api/me/export` | Member | Personal data of the member, as a JSON file to download (no `data` envelope) | 200, 400, 401, 403, 429 | US-C5 |
| PUT | `/api/me/email` | Member | Change the email address. Body: `email`, `currentPassword` (RG-21). Returns the account (`id`, `email`, `role`) | 200, 400, 401, 403, 409, 429 | US-23 |
| PUT | `/api/me/password` | Member | Change the password. Body: `currentPassword` (RG-21), `newPassword` (RG-15). New session id, other sessions closed | 204, 400, 401, 403, 429 | US-24 |
| DELETE | `/api/me` | Member | Delete the account. Body: `currentPassword` (RG-17). Favourites, comparisons, searches and sessions deleted; logged out | 204, 400, 401, 403, 429 | US-14 |

A member can only access their own data: a comparison or a search of another member returns 404 (its existence is not revealed).

All routes under `/api/me` require the **Member** role: 401 without session, 403 for an administrator (an administrator account is not a member account). The member is always the one of the session: no route takes a member id.

**Favourites (US-11, RG-16)**:

- `GET /api/me/favorites`: the favourites, the most recently added first. A published product comes as a result card (same fields as `GET /api/products`, with `bestPrice`), plus `withdrawn: false` and `addedAt`. A product archived (or no longer published) since it was added stays listed with `withdrawn: true` and `bestPrice: null` (RG-11).
- `PUT /api/me/favorites/{productId}`: only a published product can be added (404 otherwise). Adding it twice changes nothing: the primary key (member, product) keeps one row, even for two requests at the same time.
- `DELETE /api/me/favorites/{productId}`: 204, also when the product was not in the favourites.

**Saved comparisons (US-12)**, `POST /api/me/comparisons`:

- Body: `name` (1 to 100 characters, spaces trimmed) and `productIds` (2 to 4 different ids, in the order of the comparison, RG-13). Unknown fields are refused.
- Only published products can be saved: otherwise 400 on `productIds`, with the ids concerned. The comparison and its products are saved in one transaction.
- 201 with `id`, `name`, `productIds` and `createdAt`.

**Saved comparisons (US-13, RG-11)**:

- `GET /api/me/comparisons`: the comparisons of the member, the most recent first, each with `id`, `name`, `createdAt` and its `products` in their order (`id`, `slug`, `name`, `brand.name`, `productLine.name`, `withdrawn`). A product archived (or no longer published) since the saving stays listed with `withdrawn: true`. The list gives everything the member area shows, so no route reads one comparison: it is reopened in the comparator with its products (`/comparer?produits=…`), which reads the current values.
- `DELETE /api/me/comparisons/{id}`: deletes the comparison and its products. 404 when the member has no comparison with this id, also when it belongs to another member (its existence is not revealed).

**Saved searches (US-C1)**:

- `POST /api/me/searches`: body `name` (1 to 100 characters, spaces trimmed) and `criteria`, the criteria of `GET /api/products` as its query string gives them: a text for each parameter, a list of texts for `range` (`{ "q": "saumon", "lifeStage": "2,3", "range": ["protein:25:30"], "sort": "pricePerKg" }`). They are checked with the schema of `GET /api/products` itself, so a saved search can always be run again; `page` and `pageSize` are refused (a search is saved, not a page of results), and at least one criterion must be more than a sort (400 on `criteria`). The empty criteria are left out; the others are stored as given (JSON column).
- A member keeps 20 searches at most: the 21st returns 409 `SAVED_SEARCH_LIMIT`. The account row is locked while counting, so two saves at the same time cannot pass the limit.
- 201 with `id`, `name`, `criteria` and `createdAt`. Only the criteria are kept, never the results: running the search again gives the products published on that day.
- `GET /api/me/searches`: the searches of the member, the most recent first, with the same fields.
- `DELETE /api/me/searches/{id}`: 404 when the member has no search with this id, also when it belongs to another member.

**Export of the personal data (US-C5, right to data portability)**, `GET /api/me/export`:

- The body is the document itself, without the `data` envelope of the other routes: it is a file meant to be kept and reused elsewhere. Headers: `Content-Disposition: attachment; filename=mes-donnees-comparateur-croquettes-2026-12-15.json` (day of the export in France) and `Cache-Control: no-store` (personal data).
- Content: `exportedAt`, `service` (`name`, `url`), `account` (`email`, `role`, `createdAt`, `privacyAcceptedAt`, `lastLoginAt`), `favorites` (`product`, `brand`, `productLine`, `url`, `withdrawn`, `addedAt`), `comparisons` (`name`, `savedAt`, `products` in their order) and `savedSearches` (`name`, `savedAt`, `criteria`).
- A product archived (or no longer published) since then has `withdrawn: true` and `url: null` (RG-11).
- The criteria of a saved search are written with names, not ids: `{ "text": "saumon", "lifeStages": ["Adulte"], "excludedIngredients": ["Poulet"], "ranges": [{ "constituent": "Protéines brutes", "min": 25, "max": null, "unit": "%" }], "sort": "name" }`. An item that no longer exists is left out.
- Left out: the password hash, the sessions, the reset tokens and every internal id of the database.
- No query parameter is accepted (400): the member is the one of the session. Limit: 10 exports per hour for the same IP address and member (429 with `Retry-After`).

**Email address (US-23, RG-21)**, `PUT /api/me/email`:

- The current password is checked first: a wrong one returns 400 with the code `INVALID_CURRENT_PASSWORD` (error on `currentPassword`). A 401 would mean that the session has ended; and without the password, nobody can learn whether an address has an account here.
- The new address is stored trimmed and in lower case. The current address returns 400 on `email`; the address of another account, whatever its case, 409 `EMAIL_ALREADY_USED` (unique index, also for two changes at the same time).
- The session is kept: it holds the id and the role of the account, not its address.
- Limit: 10 failures per 15 minutes for the same IP address and member (429 with `Retry-After`); successful changes are not counted.

**Password (US-24, RG-21)**, `PUT /api/me/password`:

- The current password is checked first (400 `INVALID_CURRENT_PASSWORD` on `currentPassword`, as for the email address). The new password meets RG-15 and must differ from the current one (400 on `newPassword`). The confirmation typed twice is checked by the web application.
- After the change, the current session receives a new id (new `Set-Cookie`) and every other session of the member is deleted: another device, or a stolen session, is logged out.
- Same limit as the email address, with its own counter: 10 failures per 15 minutes for the same IP address and member.

**Deletion of the account (US-14, RG-17)**, `DELETE /api/me`:

- The confirmation is the password, in the body (`currentPassword`): a session left open on a shared computer is not enough to erase an account. A wrong password returns 400 `INVALID_CURRENT_PASSWORD`, and the account stays.
- The database deletes with the account its favourites, its saved comparisons with their products, its saved searches, its sessions and its password reset tokens (`ON DELETE CASCADE`). The products stay.
- Every session of the member is closed and the session cookie removed: the member is logged out on every device.
- Same limit as the other changes, with its own counter: 10 failures per 15 minutes for the same IP address and member.

### Back office

All routes under `/api/admin` require the **Admin** role: 401 if not logged in, 403 for a member (US-15).
The role is checked before the route is looked up: an unknown address under `/api/admin` also answers 401 or 403, so the list of back-office routes is not revealed.

| Method | Path | Description | Responses | Story |
|---|---|---|---|---|
| GET, POST | `/api/admin/brands` | List, create brands | 200, 201, 400, 409 | US-16 |
| GET | `/api/admin/brands/{id}` | Brand, with its numbers of product lines and products | 200, 404 | US-16 |
| PATCH, DELETE | `/api/admin/brands/{id}` | Update, delete (refused if in use) | 200, 204, 400, 404, 409 | US-16 |
| GET, POST | `/api/admin/product-lines?brand=3` | List (optionally of a brand), create product lines | 200, 201, 400, 409 | US-16 |
| PATCH, DELETE | `/api/admin/product-lines/{id}` | Update, delete (refused if in use) | 200, 204, 400, 404, 409 | US-16 |
| GET, POST | `/api/admin/{reference}` | List, create reference items | 200, 201, 400, 409 | US-18 |
| PATCH, DELETE | `/api/admin/{reference}/{id}` | Update, delete (refused if in use) | 200, 204, 400, 404, 409 | US-18 |
| GET, POST | `/api/admin/sellers` | List, create sellers | 200, 201, 400, 409 | US-19 |
| PATCH, DELETE | `/api/admin/sellers/{id}` | Update, delete (refused if in use) | 200, 204, 400, 404, 409 | US-19 |
| GET | `/api/admin/products?status=draft` | All products, any status | 200, 400 | US-17 |
| GET | `/api/admin/products/form-options` | Choices of the product form: brands with their product lines, species, food types, reference lists | 200 | US-17 |
| POST | `/api/admin/products` | Create a complete product in one transaction (optional `importId`) | 201, 400, 409, 422 | US-17, US-20 |
| GET | `/api/admin/products/{id}` | Complete product, including its `version` | 200, 404 | US-17 |
| PUT | `/api/admin/products/{id}` | Replace a complete product; the request must contain the `version` read | 200, 400, 404, 409, 422 | US-17 |
| DELETE | `/api/admin/products/{id}` | Delete (refused if published or used by members: archive instead) | 204, 404, 409 | US-21 |
| PATCH | `/api/admin/products/{id}/status` | Change status (`draft`, `published`, `archived`) | 200, 400, 404, 422 | US-21 |
| POST | `/api/admin/price-records` | Record a dated price for a package size | 201, 400 | US-19 |
| GET | `/api/admin/price-records?product=12` | Price records of a product (history) | 200, 400 | US-19 |
| GET | `/api/admin/price-records?outdated=true` | Price records to update (older than 90 days) | 200, 400 | US-19 |
| DELETE | `/api/admin/price-records/{id}` | Delete a record typed by mistake | 204, 404, 422 | US-19 |
| POST | `/api/admin/imports` | Import a barcode from Open Pet Food Facts; returns the pre-filled proposal | 201, 400, 404, 409, 422, 502, 503, 504 | US-20 |
| GET | `/api/admin/imports/{id}` | Import and its proposal | 200, 400, 404 | US-20 |
| PATCH | `/api/admin/imports/{id}` | Reject an import (`status: rejected`) | 200, 400, 404, 409 | US-20 |

`{reference}` is one of: `ingredients`, `additives`, `constituents`, `specific-needs`, `life-stages`, `body-sizes`.

**Brands and product lines (US-16)**:

- Brand: `name` (max 100, unique whatever its case and accents), `websiteUrl` (optional, `http` or `https` only, max 2048); the API also returns `slug`, `productLineCount` and `productCount`.
- Product line: `name` (max 100, unique within its brand) and `brandId`, chosen at creation only; the API also returns `slug` and `productCount`. An unknown `brandId` returns 400.
- The `slug` is made by the API from the name (lower case, no accents, hyphens) and follows it when the name changes; a name without any letter or digit is refused (400).
- `DELETE` of a brand or a product line used by a product returns 409 `REFERENCE_IN_USE`. A brand without products is deleted together with its product lines, in one transaction.

**Sellers and price records (US-19)**:

- Sellers are managed like the reference lists (`/api/admin/sellers`): `name` (max 100, unique whatever its case and accents), `websiteUrl` (optional); the API returns `priceRecordCount`, and a seller used by price records cannot be deleted (409 `REFERENCE_IN_USE`).
- Body of `POST /api/admin/price-records` (RG-03): `packagingId`, `sellerId` (unknown: 400 with the field), `price` (euros including VAT, more than 0, 2 decimals at most), `priceType` (`rrp`: recommended retail price of the brand, `direct`: direct sale by the brand, `retailer`), `recordedOn` (not in the future), `url` (page of the price, `http` or `https`). The price per kg is never sent.
- A record is never modified: a new price is a new record, and the previous ones are kept.
- Each record returned has `pricePerKg` (price ÷ net weight in kg, rounded to the cent, RG-05), `isLatest` (latest record of its package size at its seller) and `isOutdated` (latest record older than 90 days, RG-06), with its `seller`, `packaging` and `product` (name, status, brand and product line).
- `?outdated=true` lists, for each package size and seller, the latest record when it is older than 90 days, archived products excepted; the oldest first with `sort=recordedOn`. Dates are compared in the time zone of France.
- The last price record of a published product cannot be deleted: 422 `PUBLICATION_REQUIREMENTS_NOT_MET` (RG-10).

**Reference lists (US-18)**:

| Reference | Fields (besides `id` and `productCount`) | Sort | Default sort |
|---|---|---|---|
| `ingredients` | `name` (max 150) | `name`, `id` | `name` |
| `additives` | `name` (max 150), `euCode` (optional, unique, max 20), `category` (`technological`, `sensory`, `nutritional`, `zootechnical`, `coccidiostats`), `functionalGroup` (optional, max 100) | `name`, `euCode`, `id` | `name` |
| `constituents` | `code` (`^[a-z][a-z0-9_]*$`, max 30, unique, cannot be changed), `name` (unique, max 100), `unit` (max 20), `isMandatory` (default `false`), `displayOrder` (1 to 999) | `displayOrder`, `name`, `code`, `id` | `displayOrder` |
| `specific-needs` | `name` (max 100) | `name`, `id` | `name` |
| `life-stages`, `body-sizes` | `name` (max 50), created for dogs | `name`, `id` | `id` (natural order: Chiot, Adulte, Senior) |

- Lists accept `?q=` (at least 2 characters), searched in the name (and the code of additives and constituents); `%` and `_` are searched literally.
- `productCount` is the number of products using the item, whatever their status.
- Names are unique whatever their case and accents (`Maïs` and `MAIS` are the same name): 409 `ALREADY_EXISTS`, with the field in `errors`.
- `PATCH` changes the fields sent; an empty body returns 400.
- `DELETE` of an item used by a product returns 409 `REFERENCE_IN_USE`.
- The constituents `protein`, `fat`, `fibre`, `ash` (mandatory on every label, used by RG-10) and `moisture` (RG-07) cannot be deleted, and their `isMandatory` cannot change: 409 `REFERENCE_PROTECTED`.

**Search (US-01, US-04)**, `GET /api/products`:

- Only published products are listed. Parameters: `q`, the filters of the table above, `sort` (`name` by default, `pricePerKg`, `protein`, each with `-` for the descending order), `page`, `pageSize`.
- Each item is a result card: `id`, `slug`, `name`, `grainFree`, `brand` and `productLine` (`name`, `slug`), `lifeStages` and `bodySizes` (names), and `bestPrice`: the lowest current price per kg (`pricePerKg`, `price`, `netWeightG`, `seller.name`, `recordedOn`, `isOutdated`), or `null` without any price.

**Choices of the filters (US-02)**: `GET /api/brands` and `GET /api/product-lines` list only the brands and product lines having published products (`id`, `name`, `slug`, and `brandId` for a product line), by name; `?brand=3,7` keeps the product lines of these brands. `GET /api/life-stages`, `/api/body-sizes` (natural order) and `/api/specific-needs` (by name) return `id` and `name`; `GET /api/constituents` returns `code`, `name`, `unit` and `displayOrder`. Whole lists, without pagination; any query parameter other than `brand` returns 400.

**Product page (US-05, US-C3)**, `GET /api/products/{slug}`:

- Only a published product is returned; a draft, an archived product, an unknown or a malformed slug all answer 404 (`NOT_FOUND`), so a product being prepared cannot be detected.
- Response: `id`, `slug`, `name`, `labelComposition`, `grainFree`, `verificationStatus`, `updatedAt`, `brand` (`name`, `slug`, `websiteUrl`), `productLine` (`name`, `slug`), `species` and `foodType` (names), `lifeStages`, `bodySizes`, `specificNeeds` (names, in the order of the reference lists), `ingredients` (in the order of the label: `name`, `percentage`, `labelWording`), `constituents` (in their display order: `code`, `name`, `unit`, `amount`, and `dryMatterAmount`, the value on dry matter of RG-07, `null` for the moisture itself and when the moisture is not declared, US-08), `additives` (`name`, `euCode`, `category`, `functionalGroup`, `quantity`, `unit`), `packagings` and `sources` (`sourceType`, `url`, `consultedOn`, `externalId`). The status and the version are not returned.
- `packagings`: from the lightest; each one with its `netWeightG`, its `ean` and its current `prices`: the latest record at each seller (`seller` with `name` and `websiteUrl`, `price`, `priceType`, `recordedOn`, `url`), with `pricePerKg` (RG-05) and `isOutdated` (more than 90 days, RG-06), the lowest price per kg first; and its `history` (US-C3): every record of the package size, oldest first (`recordedOn`, `seller` with `id` and `name`, `price`, `priceType`, `pricePerKg`).

**Comparison (US-07)**, `GET /api/products/compare?ids=12,15,21`:

- `ids`: 2 to 4 different ids (RG-13), in the order of the comparison; otherwise 400 on `ids`.
- A product that is not, or no longer, published is not an error (no 404): its id is returned in `unavailableIds`, so that a selection kept in the browser with a product archived since then still shows the others.
- `products`, in the order of `ids`: `id`, `slug`, `name`, `brand` and `productLine` (`name`, `slug`), `lifeStages`, `bodySizes`, `specificNeeds`, `grainFree`, `hasColorants` and `hasPreservatives` (an additive of the functional group `colorants` or `conservateurs` is declared), `firstIngredients` (the first 3 of the label, with the wording of the label), `constituents` (an object by code: `amount` and `mark`, and `dryMatter` with its own `amount` and `mark`, or `null` for the moisture itself and when the moisture is not declared, US-08), `bestPrice` (the lowest current price per kg: `pricePerKg`, `price`, `netWeightG`, `seller.name`, `recordedOn`, `isOutdated`, `mark`; `null` without price), `verificationStatus` and `consultedOn` (latest consultation of a source).
- `constituents`: the rows, i.e. the constituents declared by at least one product, in their display order (`code`, `name`, `unit`).
- `mark` (RG-12): `highest` or `lowest` value of the row among the products that have one; `null` when fewer than 2 values are known or when they are all equal. No judgement: the highest is not the best.
- Values on dry matter (RG-07): value as fed × 100 ÷ (100 − moisture), rounded to 2 decimals for a % and to the unit for the energy. On dry matter, the marks are calculated among the products whose moisture is declared.

**Complete product (US-17)**:

- Body of `POST` and `PUT`: `productLineId`, `speciesId`, `foodTypeId`, `name` (max 200) are required, which is enough for a draft; `slug` (lowercase words separated by hyphens, max 220, unique) is optional: the API makes it from the brand and the name. Optional: `labelComposition` (max 10,000), `grainFree`, `verificationStatus` (`unverified` by default, or `verified`), `lifeStageIds`, `bodySizeIds`, `specificNeedIds`, `ingredients` (in the order of the label: `ingredientId`, `percentage` with 2 decimals at most, `labelWording`), `constituents` (`constituentId`, `amount` with 3 decimals at most), `additives` (`additiveId`, `quantity`, `unit`), `packagings` (`id` of an existing package size or none for a new one, `netWeightG`, `ean` with a valid GS1 check digit), `sources` (`sourceType`, `url`, `consultedOn` not in the future, `externalId`).
- The same item cannot be listed twice; every item referred to must exist (400 with the path of the field, e.g. `ingredients.2.ingredientId`). A slug or a barcode already used returns 409 `ALREADY_EXISTS` with the field.
- The status is not part of the body: a new product is a draft, and the status changes with `PATCH /status` (US-21).
- The product is saved with all its parts in one transaction: if one part is refused, nothing is saved.
- `PUT` replaces the product. Package sizes are matched by `id`: a kept package size keeps its price records; a package size missing from the body is deleted with its price records; an `id` that is not a package size of this product returns 400.
- The response is the complete product: the body fields plus `id`, `status`, `version`, `createdAt`, `updatedAt`, `brand`, `productLine`, and the names of the ingredients, constituents (in their display order) and additives.

**Import from Open Pet Food Facts (US-20)**, design in [data-import.md](data-import.md):

- Body of `POST /api/admin/imports`: `{ "barcode": "3700260215691" }` (8, 12, 13 or 14 digits with a valid check digit, otherwise 400 before any call).
- Errors, nothing being stored: barcode already used by a package size, in any writing with leading zeros: 409 `BARCODE_ALREADY_USED`; unknown to Open Pet Food Facts: 404 `UNKNOWN_BARCODE`; product of another type (food, cosmetics…): 422 `NOT_PET_FOOD`; network error, server error or unexpected answer: 502 `OPFF_UNAVAILABLE`; too many calls (more than 10 per minute from the API, or 429/503 from Open Pet Food Facts): 503 `OPFF_RATE_LIMITED`; no answer in time: 504 `OPFF_TIMEOUT`.
- Response (201, and `GET`): `id`, `barcode`, `apiVersion`, `fetchedAt`, `status` (`pending`, `mapped`, `rejected`), `productId`, `proposal` (fields of the product form: `brandId` found by slug or `null`, `productLineId` always `null`, `speciesId`, `foodTypeId`, `name`, `labelComposition`, `verificationStatus: unverified`, `packagings` with the barcode and the weight in grams if known, `sources` with the Open Pet Food Facts source) and `opff` (indicators shown to the administrator: `url`, `brands`, `quantity`, `categories`, `countries`, `completeness` in %, `ingredientsCompleted`, `nutritionFactsCompleted`, `lastModifiedOn`). The analytical constituents and the additives are never proposed.
- `POST /api/admin/products` with `importId`: the import must be pending (unknown: 400 on `importId`; already saved or discarded: 409 `IMPORT_NOT_PENDING`). The product is created `unverified` whatever the body says, and the Open Pet Food Facts source is added if the body has none (RG-19); then the import becomes `mapped`.
- `PATCH /api/admin/imports/{id}` with `{ "status": "rejected" }`: only a pending import can be discarded (otherwise 409 `IMPORT_NOT_PENDING`).

**Concurrent modification (RG-18)**: `PUT /api/admin/products/{id}` compares the `version` sent with the stored one. If they differ, the update is refused with 409 and the code `VERSION_CONFLICT`; the administrator reloads the product. The version is checked and increased by the same SQL statement (`UPDATE … SET version = version + 1 WHERE product_id = ? AND version = ?`), so that of two simultaneous saves of the same version, only one passes.

**Publication (RG-10)**: if conditions are not met, `PATCH /api/admin/products/{id}/status` returns 422 with the code `PUBLICATION_REQUIREMENTS_NOT_MET` and the list of missing items in `errors`.

**Status and deletion (US-21)**:

- Body of `PATCH /api/admin/products/{id}/status`: `{ "status": "draft" | "published" | "archived" }`. Every change is allowed; publishing checks RG-10. The response is the complete product; its `version` increases, so that a form opened before the change is refused (RG-18). The same status again changes nothing.
- The complete product contains `publication: { ready, missing }`, read from the database. Possible `missing` fields: `ingredients` (at least one), `constituents.{code}` (each mandatory constituent), `sources` (at least one), `verificationStatus` (must be `verified`), `priceRecords` (at least one, on any package size). Brand, product line and name are always present.
- A published product must stay publishable: a `PUT` that would remove a condition returns 422 `PUBLICATION_REQUIREMENTS_NOT_MET`, and nothing is saved.
- `DELETE` removes the product with its targets, composition, package sizes, price records and sources. A published product returns 409 `PRODUCT_PUBLISHED`; a product kept in the favourites or saved comparisons of members returns 409 `PRODUCT_IN_USE`: archive it instead (RG-11).

## 5. Examples

### Product in a list

```json
{
  "id": 12,
  "slug": "royal-canin-maxi-adult",
  "name": "Maxi Adult",
  "brand": { "id": 3, "name": "Royal Canin", "slug": "royal-canin" },
  "productLine": { "id": 7, "name": "Size Health Nutrition" },
  "grainFree": false,
  "lowestPricePerKg": { "value": 6.12, "seller": "Zooplus", "recordedOn": "2026-09-28", "isOutdated": false }
}
```

Values are illustrative only: they are not real product data.

### Version conflict

```json
{
  "type": "about:blank",
  "title": "Conflict",
  "status": 409,
  "code": "VERSION_CONFLICT",
  "detail": "This product was modified by another administrator. Reload it before saving again."
}
```

## 6. Security rules applied to every endpoint

- Every input (body, path, query) is validated with Zod schemas before reaching the controllers (`validate` middleware). Unknown body fields and query parameters are refused: each one is listed in `errors` with the message `Unknown field.`.
- State-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) are rejected with 403 and the code `FORBIDDEN_ORIGIN` if the `Origin` header is missing or is not the application origin (`APP_ORIGIN`). The check runs before the body is read.
- Roles are checked by middleware on the API, never only by the user interface.
- Public routes only expose published products; drafts and archived products return 404.
- Sensitive routes are rate limited (counters kept in memory, per IP address; invalid requests count too) and request bodies are size limited:

  | Route | Limit | Counted by |
  |---|---|---|
  | `POST /api/auth/register` | 10 per hour | IP address |
  | `POST /api/auth/login` | 10 failures per 15 minutes (successful logins are not counted) | IP address and email address typed |
  | `POST /api/auth/password-reset` | 5 per hour | IP address |
  | `POST /api/auth/password-reset/verify` and `/confirm` | 10 per 15 minutes, together | IP address |
  | `PATCH /api/me/email`, `PUT /api/me/password` | 10 per 15 minutes | IP address |
