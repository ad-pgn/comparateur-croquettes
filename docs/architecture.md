# Software architecture

> Status: validated during the design phase (issue #3 for the technology stack, issue #4 for the architecture).
> Implementation in progress: API layers (issue #60), database access (issue #61) and web application skeleton (issue #62).

## 1. Overview

The application is made of two Node.js applications and two databases:

- **Web application (Next.js)**: renders the pages. Public pages are rendered on the server for search engine optimisation; interactive parts run in the browser. It contains **no business logic**.
- **REST API (Express)**: business rules, security, data access. It is the single entry point to the data.
- **MySQL**: reference data (catalogue, prices, accounts, sessions).
- **MongoDB**: raw responses of the Open Pet Food Facts API (see `docs/data-import.md`).

```mermaid
flowchart TB
    browser["Browser"]
    opff["Open Pet Food Facts API<br/>(external service)"]

    subgraph origin["Single origin (reverse proxy)"]
        web["Next.js<br/>page rendering"]
        api["Express REST API<br/>business logic, security, data access"]
    end

    mysql[("MySQL<br/>catalogue, prices, accounts, sessions")]
    mongo[("MongoDB<br/>raw imported data")]

    browser -- "pages: /..." --> web
    browser -- "data: /api/..." --> api
    web -- "server-side rendering calls" --> api
    api --> mysql
    api --> mongo
    api -- "product import" --> opff
```

## 2. Single origin

The browser sees a single site:

| Path | Served by |
|---|---|
| `/...` | Next.js |
| `/api/...` | Express API |

- **Production**: a reverse proxy (Caddy) routes requests to the right application according to the path, and provides HTTPS (`caddy/Caddyfile`, docs/deployment.md, section 4).
- **Development**: Next.js forwards `/api/*` to the Express API with its `rewrites` configuration.
- **Server-side rendering**: Next.js calls the API directly through an internal URL (environment variable), without going through the browser.

Reasons:

- session cookies work without cross-site configuration;
- no CORS configuration is needed, which removes a common source of security misconfiguration.

## 3. Rendering strategy

| Pages | Rendering | Reason |
|---|---|---|
| Home, search results, product page, legal pages | Server-side | Search engine optimisation |
| Filters, sorting, selection, comparator | Client-side | Interactivity |
| Member area, back office | Client-side, `noindex` | Private pages, not meant to be indexed |

Search filters and the comparison selection are stored **in the URL** (for example `/croquettes?bodySize=4&lifeStage=2` or `/comparer?produits=12,15,21`):

- a search or a comparison can be shared with a link;
- the browser back button works as expected;
- the server can render the right results directly.

While the visitor browses, the products chosen for a comparison (US-06) are also kept in the `localStorage` of the browser, so that the selection stays from page to page and after a reload; the comparator address carries the same products. The address decides what is compared (US-07): opening a shared link makes its products the selection of the browser; the comparator with fewer than 2 products in its address opens the kept selection. Only the products chosen are stored, nothing is sent to the server: storage strictly needed for the service asked for, without consent to collect.

## 4. Authentication and session security

Authentication uses **server-side sessions stored in MySQL**.

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Express API
    participant DB as MySQL

    B->>A: POST /api/auth/login (email, password)
    A->>A: Rate limiting, input validation
    A->>DB: Find user by email
    A->>A: Verify Argon2id hash
    A->>DB: Create session (new session id)
    A-->>B: Set-Cookie: session id (httpOnly, Secure, SameSite=Lax)

    B->>A: POST /api/favorites (cookie sent automatically)
    A->>A: Check Origin header
    A->>DB: Load session, check role
    A-->>B: 201 Created
```

Security measures:

| Measure | Purpose |
|---|---|
| `httpOnly` cookie | The session id cannot be read by JavaScript (mitigates XSS impact) |
| `Secure` cookie (production) | The cookie is only sent over HTTPS |
| `SameSite=Lax` cookie | The cookie is not sent by other sites on state-changing requests |
| `Origin` header check on state-changing requests | Second layer of CSRF protection |
| New session id at login | Prevents session fixation |
| Session deleted at logout and account deletion | Immediate revocation |
| Argon2id password hashing | Algorithm recommended first by OWASP |
| Login rate limiting | Slows down brute-force attacks |
| Generic login error message | Does not reveal whether an email address exists |

Implementation (issue #77):

- `express-session` with a store backed by the `session` table (`api/src/auth/SessionStore.js`); the `user_account_id` column lets the API close every session of a member at once.
- No session and no cookie for anonymous visitors (`saveUninitialized: false`).
- A session expires after `SESSION_TTL_HOURS` without activity (24 hours by default): the expiry date is extended on each request. Expired sessions are refused when read and deleted every 15 minutes.
- The session holds the user id and role. Any change of email address, password or role closes the member's sessions, so a session never keeps outdated rights.
- `requireAuth` and `requireRole('admin')` protect the routes: 401 without session, 403 with an insufficient role.
- The role is read from the session stored on the server, never from the request: the cookie only holds the signed session id, so a member cannot claim the admin role.
- Back office (issue #27): the router of `/api/admin` applies `requireRole('admin')` once, before all its routes; a back-office route added later is protected without anything to remember. In the web application, the back-office layout shows the back office to administrators, a refusal page to members, and sends visitors to the login page; this only adapts the display, the API refuses the data.

Rejected alternative: **JWT**. A token stays valid until it expires (no immediate logout or revocation without a deny list), and storing it in `localStorage` exposes it to XSS. JWT fits multiple services or mobile clients, which is not the case here.

**Rule: security is enforced by the API, never only by the user interface.** Next.js may redirect an anonymous visitor for convenience, but the API is what refuses access.

## 5. API internal architecture

The API is organised in layers. Each layer has a single responsibility and is implemented as classes.

```mermaid
flowchart LR
    req["HTTP request"] --> routes["Routes"]
    routes --> mw["Middlewares<br/>auth, role, validation, rate limiting"]
    mw --> ctrl["Controllers<br/>HTTP in and out"]
    ctrl --> svc["Services<br/>business rules, transactions"]
    svc --> calc["Calculators<br/>price per kg, dry matter"]
    svc --> repo["Repositories<br/>data access"]
    repo --> mysql[("MySQL")]
    repo --> mongo[("MongoDB")]
    svc --> client["Clients<br/>external APIs"]
    client --> opff(["Open Pet Food Facts"])
```

| Layer | Responsibility | Example |
|---|---|---|
| Routes | Map a URL and a method to a controller | `GET /api/products/:slug` |
| Middlewares | Cross-cutting concerns | `requireRole('admin')` |
| Controllers | Read the request, call a service, send the HTTP response | `ProductController` |
| Services | Business rules and transactions | `ProductService.publish()` checks the publication rules |
| Calculators | Pure business calculations, without dependencies | `PriceCalculator`, `NutritionCalculator` |
| Repositories | Data access only | `ProductRepository` (MySQL), `ImportRepository` (MongoDB) |
| Clients | Calls to an external API, errors turned into typed errors | `OpenPetFoodFactsClient` |
| Mappers | Pure conversion of external data into a proposal | `mapImport()` (Open Pet Food Facts) |

Design principles:

- **Dependency injection through constructors**: a service receives its repositories as parameters, so it can be unit tested with test doubles, without a database.
- **Validation at the edge**: every input is validated with Zod schemas before reaching the controllers.
- **Typed errors, centralised handling**: services throw typed errors (`NotFoundError`, `ValidationError`, `ConflictError`, `ForbiddenError`…); a single error-handling middleware turns them into JSON responses with a consistent format. No stack trace or internal detail is sent to the client.
- **HTTP hardening**: security headers with Helmet, request body size limit.
- **Rules written once for both sides**: `shared/` holds the password rule (RG-15), the slug and the barcode check digit; the API and the web forms import the same modules.
- **Calculated values** (US-19): the price per kg (RG-05) and the age of a price (RG-06) are pure functions of `src/calculators/prices.js`, unit tested; the price per kg is calculated in cents, so that a price such as 1.15 € is not distorted by binary decimals. The « latest record » of a package size at a seller is found by a correlated subquery.
- **Status of a product** (US-21): the status change locks the row of the product (`SELECT … FOR UPDATE`) until the end of its transaction, so the conditions of publication (RG-10) are checked on the data that will really be published; an update of a published product checks them again in its own transaction.
- **Complete product** (US-17): the product and all its parts are written in one transaction (`sequelize.transaction`); a refused part rolls everything back. Concurrent modifications (RG-18) use optimistic locking: the version is checked and increased by the `UPDATE` itself, so the check and the write cannot be separated by another save. Package sizes are matched by id, so that their price records are kept.
- **Brands and product lines** (US-16): a brand without products is deleted with its product lines in one transaction; if a foreign key refuses one line, nothing is deleted. The slug is made by the service from the name (`src/utils/slug.js`).
- **Catalogue import** (issue #97): `npm run catalog:import` (`scripts/import-catalog.js`) is another entry point of the same layers: `CatalogImportService` validates each value with the schema of the back-office form, then calls the same services. Each product is imported in one transaction with the items it creates, its parts and its price records. The repositories accept the transaction of the caller (`{ transaction }`): their own `sequelize.transaction()` then becomes a savepoint inside it, so a product in error saves nothing. A dry run rolls the transaction back after doing everything.
- **Import from Open Pet Food Facts** (US-20, [data-import.md](data-import.md)): `ImportService` checks that the barcode is not used yet, calls `OpenPetFoodFactsClient` (pinned API version, `User-Agent`, timeout, at most 10 calls per minute), stores the raw response with `ImportRepository` (MongoDB), then `mapImport()` turns it into a proposal for the product form. Saving the completed product goes through `ProductService` (MySQL transaction), then the import is linked to the product. MySQL and MongoDB share no transaction: if the link fails, the product is kept and the error is logged.
- **Reference lists** (US-18): one repository configured per table (model, unique constraints, link table to products) serves the six lists, so the four routes of each list share the same code. The number of products using each item is read in the same query (subquery); the foreign keys `ON DELETE RESTRICT` refuse the deletion of an item in use even if a product uses it between the check and the deletion.
- **Lists written once** (issue #94): `listQuerySchema()` validates `page`, `pageSize`, `sort` and the filters of a list; `findPage()` reads one page and the total in two queries. The sort value is looked up in the columns declared by the repository (allow list), so a request never chooses what is written in the SQL query.

## 6. Web application organisation

- **Routes**: Next.js file-based routing. Two frames: the group `(site)` (header and footer) for the public site and the member area, and `back-office` (side navigation, screen E7). The parentheses keep the group name out of the addresses.
- **UI components**: a small internal component library (button, form field, card, table, dialog) styled with Sass and CSS Modules, based on design tokens (CSS custom properties) from the visual identity.
- **Feature components**: search, filters, comparator, member area, back office.
- **Results page** (US-01, US-02, US-04): `/croquettes?q=…&stade=2&gabarit=4&tri=…&page=…` is rendered on the server from its address, so a search can be shared and works without JavaScript (`GET` forms, `next/form` for the search). The address is in French; the site turns it into the parameters of the API (`lib/search.js`, `lib/filters.js`). Filters: on a wide screen, a column whose choices apply at once (the address changes, the server renders the new results); on a narrow screen, a panel in a native `<dialog>` that counts the results of the choices before applying them. Active filters are links, so they can be removed one by one without JavaScript.
- **Product page** (US-05): `/croquettes/{slug}` is rendered on the server (Server Component): the whole page is in the HTML sent, with its title, description, canonical link and structured data (schema.org `Product`, without any rating, RG-12). The same request to the API serves the metadata and the page (`cache` of React); a product that is not published answers 404. The canonical links use `SITE_URL`.
- **API client**: a single module wrapping `fetch` calls to the API.
- **No business logic**: calculations and rules live in the API only.

## 7. Repository structure

```text
comparateur-croquettes/
├── api/                 # Express API (layers, tests)
├── web/                 # Next.js application
├── shared/              # Rules shared by the API and the web application (no dependency)
├── database/            # SQL scripts: schema, users and privileges, test data, backup
├── docs/                # Documentation
├── .github/             # Templates and continuous integration
├── caddy/               # Reverse proxy of production (Caddyfile)
├── ops/                 # Scripts of the server: backups, restore, purge, cron table
├── docker-compose.yml   # Development: MySQL, MongoDB, administration tool, Mailpit
└── docker-compose.prod.yml  # Production: Caddy, API, web application, MySQL, MongoDB (docs/deployment.md)
```

Each application has its own `package.json`; no monorepo tooling is used. `shared/` holds plain JavaScript modules without dependencies, imported by relative path (issue #78).

## 8. Development environment

- MySQL, MongoDB and an administration tool run in Docker containers.
- Next.js and the Express API run directly on the host machine.
- Configuration is provided through environment variables (`.env` files, never committed; `.env.example` files are committed).
- Outgoing emails (password reset) are captured in development by a local test SMTP server running in a container,
  which displays them in a web page: no real email is sent. The production email provider is chosen with the deployment.

## 9. Open points

| Topic | Issue |
|---|---|
| Exact role of MongoDB and import flow | #7 |
| REST API contract (endpoints, error format, pagination) | #8 |
| Data model (MCD, MLD) | #5, #6 |
| Production email provider | Deployment (M8) |
