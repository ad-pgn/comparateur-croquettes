# API

Express REST API: business rules, security and data access.
See [docs/architecture.md](../docs/architecture.md) (section 5) and [docs/api-contract.md](../docs/api-contract.md).

## Commands

Run from the `api` folder, with Node.js 26:

```powershell
npm install        # install the dependencies
npm run dev        # start the API and restart it when a file changes
npm start          # start the API
npm test           # run the tests (Vitest, Supertest)
```

Configuration: copy `.env.example` to `.env`. The API refuses to start with an invalid configuration.

## Structure

| Folder | Layer |
|---|---|
| `src/routes/` | Map a URL and a method to a controller |
| `src/middlewares/` | Cross-cutting concerns (error handling, then authentication, roles, validation) |
| `src/controllers/` | Read the request, call a service, send the HTTP response |
| `src/services/` | Business rules and transactions |
| `src/calculators/` | Pure business calculations (price per kg, dry matter) |
| `src/repositories/` | Data access (MySQL, MongoDB) |
| `src/errors/` | Typed errors, turned into Problem Details responses (RFC 9457) |
| `src/config/` | Configuration read from environment variables and validated with Zod |
| `tests/` | Tests |

`src/app.js` builds the application from its dependencies (dependency injection), so that tests use test doubles
instead of databases. `src/server.js` starts the HTTP server.
