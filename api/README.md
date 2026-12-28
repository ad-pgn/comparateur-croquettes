# API

Express REST API: business rules, security and data access.
See [docs/architecture.md](../docs/architecture.md) (section 5) and [docs/api-contract.md](../docs/api-contract.md).

## Commands

Run from the `api` folder, with Node.js 26:

```powershell
npm install               # install the dependencies
npm run dev               # start the API and restart it when a file changes
npm start                 # start the API
npm test                  # unit tests (Vitest, Supertest): no database needed
npm run test:integration  # integration tests against the Docker databases and Mailpit (credentials from .env)
npm run mail:test -- a@b.fr # send an example email (visible in Mailpit, http://localhost:8025)
npm run admin:create      # create an administrator account (questions in the terminal)
npm run catalog:import    # load the catalogue data files of database/catalog/ into MySQL (see below)
npm run accounts:purge    # delete the member accounts without login for 3 years (see below)
npm run lint              # ESLint (must report nothing, see CONTRIBUTING.md)
npm run format            # format the code with Prettier
```

Configuration: copy `.env.example` to `.env` and set `SESSION_SECRET` (command given in the file). The API refuses to start with an invalid configuration,
or if MySQL or MongoDB cannot be reached.

## Structure

| Folder              | Layer                                                                                                                                                                                         |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/`       | Map a URL and a method to a controller                                                                                                                                                        |
| `src/middlewares/`  | Cross-cutting concerns: error handling, input validation (`validate`), `Origin` check against CSRF (`requireSameOrigin`), rate limits (`rateLimit`), authentication and roles (`requireAuth`) |
| `src/controllers/`  | Read the request, call a service, send the HTTP response                                                                                                                                      |
| `src/services/`     | Business rules and transactions                                                                                                                                                               |
| `src/calculators/`  | Pure business calculations (price per kg, dry matter)                                                                                                                                         |
| `src/repositories/` | Data access (MySQL through the models, MongoDB through the official driver)                                                                                                                   |
| `src/clients/`      | Calls to external APIs: `OpenPetFoodFactsClient` (US-20)                                                                                                                                      |
| `src/mappers/`      | Pure conversion of external data: an Open Pet Food Facts response into a product proposal (US-20)                                                                                             |
| `src/models/`       | Sequelize models: one per table of `database/init/01-schema.sql`, with their associations                                                                                                     |
| `src/database/`     | Connections to MySQL (Sequelize) and MongoDB (official driver), health checks                                                                                                                 |
| `src/validation/`   | Zod schemas of the requests: shared fields (`fields.js`), lists (`list.js`), password (RG-15), authentication, reference lists, brands, products, prices, catalogue files, imports            |
| `src/auth/`         | Server-side sessions: MySQL session store, session middleware, opening and closing a session                                                                                                  |
| `src/email/`        | Email sending: SMTP transport (Nodemailer), `EmailService`, French templates                                                                                                                  |
| `src/cli/`          | Helpers of the command-line scripts (questions in the terminal, hidden password)                                                                                                              |
| `src/errors/`       | Typed errors, turned into Problem Details responses (RFC 9457)                                                                                                                                |
| `src/config/`       | Configuration read from environment variables and validated with Zod                                                                                                                          |
| `tests/`            | Unit tests (`tests/*.test.js`) and integration tests (`tests/integration/`)                                                                                                                   |

`src/app.js` builds the application from its dependencies (dependency injection), so that tests use test doubles
instead of databases. `src/server.js` opens the database connections, starts the HTTP server and closes everything
on shutdown.

## Administrator accounts

An administrator is never created by the public registration (RG-15): run `npm run admin:create` on the server, from
the `api` folder. The command asks for the email address and the password twice; the password is not shown while it is
typed and is never passed as an argument (it would appear in the list of processes and in the terminal history). Same
rules as a registration: valid and unused address, password meeting RG-15, Argon2id hash.

Every route under `/api/admin` (back office, US-15) is reserved for administrators: `src/routes/admin.js` checks the
role once, before all its routes (401 without session, 403 for a member), so a route added later cannot forget it.

In the same way, every route under `/api/me` (member area, milestone M7) is reserved for members: `src/routes/member.js`
checks the role once (401 without session, 403 for an administrator). The member is always the one of the session: no
route takes a member id.

## Purge of the accounts left unused

`npm run accounts:purge` deletes the member accounts without login for 3 years (issue #134, privacy policy), with their
favourites, comparisons, searches, sessions and reset tokens (`ON DELETE CASCADE`). The date of the last login
(`last_login_at`) is set at the registration and at each successful login; an account without this date counts from its
creation. Administrator accounts are never deleted.

```powershell
npm run accounts:purge -- --dry-run   # show how many accounts would be deleted, delete nothing
npm run accounts:purge                # delete them
```

The command only shows numbers, never an email address, so that its output can be kept in the logs of a scheduled run.
In production, it is run on a schedule (for example once a month), set up with the deployment (milestone M8).

## Catalogue import

`npm run catalog:import` loads the data files of `database/catalog/` (61 products, see
[database/catalog/README.md](../database/catalog/README.md)) into MySQL. The containers must be started.

```powershell
npm run catalog:import -- --dry-run   # check everything and show the result, save nothing
npm run catalog:import                # import every file (products saved as drafts)
npm run catalog:import -- --publish   # also publish the products that meet the conditions of RG-10
npm run catalog:import -- ../database/catalog/acana.json   # import some files only
```

- Same rules as the back office: every write goes through the services (`BrandService`, `ReferenceService`,
  `ProductService`, `PriceRecordService`) after the validation of their form (`src/services/CatalogImportService.js`).
  The files are first checked with `catalogFileSchema`.
- Missing brands, product lines, ingredients, additives and sellers are created from their unique name. The fixed
  reference lists (species, food types, life stages, sizes, needs, constituents) must already contain the names used.
- One transaction per product, with what it needs, its parts and its price records: a product in error saves
  nothing and does not stop the others. Repositories accept the transaction of the caller; their own transaction
  then becomes a savepoint inside it.
- Can be run again: a product with the same slug is updated (its package sizes are matched by weight and keep their
  price records), and a price already recorded (same package size, seller and date) is not recorded twice. The file
  is the reference: an update made in the back office on an imported product is replaced by the content of the file.
- A dry run does everything, then rolls each transaction back.
- Summary at the end: products created, updated, in error (with the reason), published; exit code 1 if a file or a
  product is in error.

## Import from Open Pet Food Facts

The back office pre-fills a product from its barcode (US-20, design: [docs/data-import.md](../docs/data-import.md)).

- `POST /api/admin/imports` checks the barcode, refuses it if a package size already uses it (409), calls
  `GET {OPFF_BASE_URL}/api/v3.5/product/{barcode}`, stores the raw response in MongoDB (`opff_imports`, status
  `pending`) and returns the proposal for the product form, with data quality indicators.
- `POST /api/admin/products` with the `importId` creates the completed product as an unverified draft with its
  Open Pet Food Facts source (RG-19), then marks the import `mapped`; `PATCH /api/admin/imports/{id}` with
  `{ "status": "rejected" }` discards it.
- Settings (optional): `OPFF_BASE_URL` (`https://world.openpetfoodfacts.org` by default) and `OPFF_TIMEOUT_MS`
  (10,000 by default). The API sends at most 10 calls per minute (the limit of Open Pet Food Facts is 15).
- The tests never call Open Pet Food Facts: they read recorded responses (`tests/fixtures/opff/`).

## Database access

- The schema is created by the SQL script, never by Sequelize: `sequelize.sync()` is not used, and the application
  user cannot change the schema. `tests/integration/models.test.js` checks that every table has a model and that
  each model matches its table (column names, types, nullability, primary key).
- Connections use the application users (least privilege), never root.
- MySQL connections are encrypted (TLS); dates are stored in UTC.
- Repositories receive their connection (models or MongoDB database) through their constructor.
- Lists (docs/api-contract.md, section 3): the route validates its query string with `listQuerySchema()`
  (`src/validation/list.js`), and the repository reads the page with `findPage()` (`src/repositories/pagination.js`),
  which only sorts by the columns it declares.

## Production image

`api/Dockerfile` builds the image of the API from the root of the repository (production dependencies only, run as
the `node` user). In the production stack, the scripts above run inside the container, for example
`docker compose -f docker-compose.prod.yml --env-file .env.production exec api npm run admin:create`. See
[docs/deployment.md](../docs/deployment.md).
