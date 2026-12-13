# Web application

Next.js application (App Router, JavaScript): page rendering only, no business logic.
See [docs/architecture.md](../docs/architecture.md) (section 6) and [docs/visual-identity.md](../docs/visual-identity.md).

## Commands

Run from the `web` folder, with Node.js 26:

```powershell
npm install     # install the dependencies
npm run dev     # development server on http://localhost:3000
npm run build   # production build (downloads the Source Sans 3 font files, internet access required)
npm start       # serve the production build
npm test        # unit tests (Vitest)
npm run lint    # ESLint (must report nothing, see CONTRIBUTING.md)
npm run format  # format the code with Prettier
```

Configuration (optional in development): copy `.env.example` to `.env.local`.
`API_INTERNAL_URL` is the address of the API seen from the Next.js server (default `http://localhost:3001`).
`SITE_URL` is the public address of the site, used in the canonical links of the indexed pages (default
`http://localhost:3000`).
In development, `/api/*` requests are forwarded to the API, so the browser talks to a single origin, as in production.

## Structure

| Path                                     | Content                                                                                                                                                                                                                      |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/app/`                               | Root layout (document, font, session state), 404 page, icons and manifest                                                                                                                                                    |
| `src/app/(site)/`                        | Public site and member area, inside the header and footer frame; the parentheses keep `(site)` out of the addresses                                                                                                          |
| `src/app/(site)/dev/composants/`         | Development page showing the form components (404 in production)                                                                                                                                                             |
| `src/app/(site)/inscription/`            | Registration page (screen E5b, US-09)                                                                                                                                                                                        |
| `src/app/(site)/mon-compte/`             | Member area (screen E6), not indexed: email address, link to the back office for an administrator, logout; redirects to the login page without session                                                                       |
| `src/app/(site)/connexion/`              | Login page (screen E5a, US-10), back to the `?retour=` page after login                                                                                                                                                      |
| `src/app/(site)/mot-de-passe-oublie/`    | Password reset request (screen E5c, US-25): same message whether the address has an account or not                                                                                                                           |
| `src/app/(site)/nouveau-mot-de-passe/`   | New password (screen E5d), token read after `#jeton=` then removed from the address; not indexed, `Referrer-Policy: no-referrer`                                                                                             |
| `src/app/(site)/croquettes/`             | Results page (E2, US-01, US-04), rendered on the server from its address (`q`, `tri`, `page`)                                                                                                                                |
| `src/app/(site)/croquettes/[slug]/`      | Product page (E3, US-05), rendered on the server: metadata, canonical link, structured data; 404 page for a product that is not published                                                                                    |
| `src/app/back-office/`                   | Back office (screen E7, US-15), not indexed: administrators only, refusal page for a member, login page for a visitor; `/back-office` opens the products                                                                     |
| `src/app/back-office/produits/`          | Products (E7, US-17): list with filters; `nouveau` and `{id}`: complete product form (E8)                                                                                                                                    |
| `src/app/back-office/enseignes/`         | Sellers (US-19): allowed sources of prices, with their number of price records                                                                                                                                               |
| `src/app/back-office/imports/`           | Import by barcode from Open Pet Food Facts (E9, US-20); `{id}`: product form filled with the import (E8)                                                                                                                     |
| `src/app/back-office/releves/`           | Price records to update (US-19, RG-06)                                                                                                                                                                                       |
| `src/app/back-office/marques/`           | Brands (US-16); `/back-office/marques/{id}`: product lines of a brand                                                                                                                                                        |
| `src/app/back-office/referentiels/`      | Reference lists (US-18): one page per list (`ingredients`, `additives`…), with search, sort, pagination, add, update and delete                                                                                              |
| `src/components/back-office/references/` | `ReferenceManager` (one reference list) and `ReferenceNav` (the six lists)                                                                                                                                                   |
| `src/components/back-office/lists/`      | `ListManager` (search, sorted and paginated table, add, update, delete) and `ItemForm`, shared by the reference lists, the brands and the product lines                                                                      |
| `src/components/back-office/brands/`     | `BrandManager` (brands) and `ProductLineManager` (product lines of one brand)                                                                                                                                                |
| `src/components/back-office/products/`   | `ProductList` (E7), `ProductEditor` (loading, checks, saving, conflict RG-18), `ProductForm` (the seven sections of E8), `ProductStatusPanel` (US-21) and `PriceRecordsPanel` (history and new price, US-19)                 |
| `src/components/back-office/imports/`    | `BarcodeImport` (search, reject, E9) and `ImportDetails` (data received, quality, ODbL attribution)                                                                                                                          |
| `src/components/back-office/prices/`     | `OutdatedPriceList` (records to update)                                                                                                                                                                                      |
| `src/components/back-office/sellers/`    | `SellerManager`                                                                                                                                                                                                              |
| `src/components/layout/`                 | `SiteShell`, `Header`, `Footer`, `Brand`, `Container`, `Breadcrumb`                                                                                                                                                          |
| `src/components/back-office/`            | `AdminGate` (who sees the back office), `BackOfficeShell` (side navigation), `AccessDenied`, `PageHeader`                                                                                                                    |
| `src/components/search/`                 | `SearchForm` (home page and results), `SortSelect`, `ProductCard`; `filters/`: `FilterPanel` (sections of the filters), `SidebarFilters` (desktop column, E2), `MobileFilters` (panel E2b), `ActiveFilters` (removable tags) |
| `src/components/product/`                | `ProductSheet`: the sections of the product page (prices as cards on a narrow screen and as a table on a wide one, constituents, composition, additives, sources)                                                            |
| `src/components/auth/`                   | `AuthProvider` and `useAuth`: state of the session shared by the header and the pages (the API remains the judge)                                                                                                            |
| `src/components/ui/`                     | Form components (`Button`, `TextField`, `PasswordField`, `Select`, `TextArea`, `Checkbox`, `Alert`, `ErrorSummary`) and list components (`DataTable`, `Pagination`, `Tag`, `ConfirmDialog`, `StatusMessage`)                 |
| `src/styles/_tokens.scss`                | Design tokens as CSS custom properties (docs/visual-identity.md, section 8)                                                                                                                                                  |
| `src/styles/_breakpoints.scss`           | Breakpoints and the `from()` mixin (media queries cannot use CSS custom properties)                                                                                                                                          |
| `src/styles/globals.scss`                | Base styles, focus indicator, skip link                                                                                                                                                                                      |
| `src/lib/password-policy.js`             | Password rule RG-15, re-exported from `shared/` (same rule as the API)                                                                                                                                                       |
| `src/lib/api-client.js`                  | Single module calling the API (`apiRequest`, `ApiError`)                                                                                                                                                                     |
| `src/lib/form-errors.js`                 | Turns an API error into French messages, under each field or for the whole form                                                                                                                                              |
| `src/lib/item-form.js`                   | Helpers of the back-office lists: form values, checks before sending, request body, messages agreed with the gender of the items                                                                                             |
| `src/lib/brands.js`                      | Brands and product lines as the interface shows them                                                                                                                                                                         |
| `src/lib/product-form.js`                | State of the product form and its conversions (product read ↔ form ↔ request body), checks before sending, French messages of the API errors                                                                                 |
| `src/lib/products.js`                    | Labels of the products (statuses, verification, source types)                                                                                                                                                                |
| `src/lib/imports.js`                     | Import by barcode: check of the barcode, French messages of the API errors, quality indicators, form filled with the proposal                                                                                                |
| `src/lib/search.js`                      | Results page: address in French ↔ parameters of the API, sorts, number of results, tags and price of the cards                                                                                                               |
| `src/lib/filters.js`                     | Filters (US-02): address ↔ state ↔ parameters of the API, product lines of the brands checked, active filters                                                                                                                |
| `src/lib/product-page.js`                | Product page: composition, constituents (moisture always shown), additives by category, price rows, sources, meta description and structured data                                                                            |
| `src/lib/public-products.js`             | Reads a published product on the Next.js server, one request for the metadata and the page                                                                                                                                   |
| `src/lib/prices.js`                      | Price records as the interface shows them: price types, French formats of prices, weights and dates, checks before sending                                                                                                   |
| `src/lib/catalogue-rules.js`             | Slug and barcode check digit, shared with the API (`shared/`)                                                                                                                                                                |
| `src/lib/flash.js`                       | Message kept for the next page (« Produit créé. »), in memory only                                                                                                                                                           |
| `src/lib/references.js`                  | The six reference lists as the interface shows them: names, columns, form fields and checks                                                                                                                                  |
| `src/lib/list-params.js`                 | Sorting and pagination of a list through its address (`?sort=-name&page=2`)                                                                                                                                                  |
| `src/lib/back-office-access.js`          | What the back office shows from the state of the session (the API checks the role again)                                                                                                                                     |
| `src/lib/safe-return-path.js`            | Page to go back to after login: internal paths only (protection against open redirects)                                                                                                                                      |
| `src/lib/validation/`                    | Checks of each form before sending, with French messages (the API checks again)                                                                                                                                              |
| `src/assets/`                            | Header badge (192 px PNG generated from the SVG logo, resized by `next/image`)                                                                                                                                               |
| `public/brand/`                          | Android icons referenced by the manifest                                                                                                                                                                                     |
| `tests/`                                 | Unit tests                                                                                                                                                                                                                   |

## Style rules

- Styles are Sass CSS Modules (`*.module.scss`), one per component.
- Colours, font sizes, line heights, spacings and radii always come from the tokens: no raw value.
- Mobile first: base styles for small screens, `@include bp.from('sm' | 'md' | 'lg')` for larger ones.
- The font is self-hosted by `next/font`: browsers never contact Google servers.
