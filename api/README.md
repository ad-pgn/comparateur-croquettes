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
| `src/models/`       | Sequelize models: one per table of `database/init/01-schema.sql`, with their associations                                                                                                     |
| `src/database/`     | Connections to MySQL (Sequelize) and MongoDB (official driver), health checks                                                                                                                 |
| `src/validation/`   | Zod schemas of the requests: shared fields (`fields.js`), lists (`list.js`), password (RG-15), authentication, reference lists, brands, products                                              |
| `src/auth/`         | Server-side sessions: MySQL session store, session middleware, opening and closing a session                                                                                                  |
| `src/email/`        | Email sending: SMTP transport (Nodemailer), `EmailService`, French templates                                                                                                                  |
| `src/cli/`          | Helpers of the command-line scripts (questions in the terminal, hidden password)                                                                                                              |
| `src/utils/`        | Small pure helpers: slugs (`slug.js`), barcode check digit (`gtin.js`)                                                                                                                        |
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
