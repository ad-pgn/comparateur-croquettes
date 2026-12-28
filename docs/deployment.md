# Deployment

How comparateur-croquettes runs in production, and how to install it again from scratch. This document
grows with milestone M8: each issue adds its section. It never holds a secret or the address of the server.

| Section | Issue |
|---|---|
| 1. Production architecture | #140 |
| 2. Server | #139 (to be written) |
| 3. Production stack | #140 |

## 1. Production architecture

A single virtual machine runs every part of the site in Docker containers, described in one file,
`docker-compose.prod.yml`:

```mermaid
flowchart LR
    browser["Browser"] -- "port 3000 until #141,<br/>then HTTPS through the reverse proxy" --> web
    subgraph app ["network app"]
        web["web<br/>Next.js, standalone server"]
        api["api<br/>Express"]
    end
    subgraph data ["network data (internal)"]
        mysql[("mysql<br/>MySQL 9.7")]
        mongo[("mongo<br/>MongoDB 8")]
    end
    web -- "/api/* and server-side rendering" --> api
    api --> mysql
    api --> mongo
    api -- "internet: Open Pet Food Facts, SMTP" --> internet(("Internet"))
```

- **One origin for the browser** (docs/architecture.md, section 2). Until the reverse proxy is added
  (issue #141), Next.js forwards `/api/*` to the API itself, as in development.
- **The databases are on an internal network**: no published port, no internet access. Only the API
  reaches them, with its application users (least privilege, `database/init/03-users.sh`).
- **The images are built on the machine that runs them.** The server has an Arm64 processor and a
  PC an x86-64 one: building on the spot gives the right native modules (argon2, sharp) without
  cross-compiling.

## 2. Server

To be written with issue #139: creation of the virtual machine, SSH access, firewall, automatic security
updates, Docker.

## 3. Production stack

### Files

| File | Role |
|---|---|
| `api/Dockerfile` | Image of the API: production dependencies only, run as the `node` user |
| `web/Dockerfile` | Image of the web application: Next.js standalone server, run as the `node` user |
| `api/Dockerfile.dockerignore`, `web/Dockerfile.dockerignore` | Files sent to each build: everything is left out, then only what the image needs is let in |
| `docker-compose.prod.yml` | The four services, their networks, volumes, health checks and start order |
| `.env.production.example` | Every production variable, without any secret; copied to `.env.production`, never committed |

Both images are built from the root of the repository, because the API and the web application import
`shared/`, and the catalogue import of the API reads `database/catalog/`. Inside the images, the files keep
the layout of the repository (`/app/api`, `/app/web`, `/app/shared`), so the relative imports work unchanged.

### Images

| | API | Web application |
|---|---|---|
| Base | `node:26-slim` (Debian) | `node:26-slim` (Debian) |
| Build | 2 stages: `npm ci --omit=dev`, then the code | 2 stages: `npm ci` and `next build`, then the standalone server only |
| Holds | `src/`, `scripts/`, production `node_modules`, `shared/`, `database/catalog/` | `.next/standalone`, `.next/static`, `public/` |
| Never holds | `.env`, tests, ESLint, Vitest, Prettier | `.env`, tests, `node_modules` of development, sources of the pages |
| User | `node` (files owned by `root`, read-only for the application) | `node`; only `.next/cache` (optimised images) is writable |
| Health check | `GET /api/health`: 503 when a database does not answer | `GET /mentions-legales`, a static page |

The web image is built with two values, given by `docker-compose.prod.yml`:

- `API_INTERNAL_URL=http://api:3001`: the address of the API on the Docker network, written into the
  forwarding of `/api/*` at build time and used by server-side rendering;
- `SITE_URL`, equal to `APP_ORIGIN`: the public address of the site, base of the absolute addresses of
  the pages (canonical links, previews on social networks). It is also given at run time, but the pages
  built in advance keep the value of the build: **after a change of `APP_ORIGIN`, build the web image again.**

### Configuration

`.env.production` holds every value, read by Docker Compose (`--env-file`). Each service only receives the
variables it needs: the API never receives the root passwords of the databases. A missing required variable
stops `docker compose` with a message naming it; an invalid one stops the API, which lists the invalid
variables without their values.

Secrets are generated with `openssl rand -hex 32`, one for each variable, and the file is readable by its
owner only (`chmod 600`).

### Start and stop

```bash
cp .env.production.example .env.production   # then replace every "change-me" value
docker compose -f docker-compose.prod.yml --env-file .env.production up -d --build
docker compose -f docker-compose.prod.yml --env-file .env.production ps        # every service "healthy"
docker compose -f docker-compose.prod.yml --env-file .env.production logs -f api
docker compose -f docker-compose.prod.yml --env-file .env.production down      # keeps the data (volumes)
```

On the first start, with empty volumes, MySQL runs `database/init/` (schema, reference data, users) and
MongoDB runs `database/mongo-init/` (collection, validator, application user). Later starts keep the data.

The scripts of the API run inside its container, with the configuration of the container:

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production exec api npm run catalog:import -- --dry-run
docker compose -f docker-compose.prod.yml --env-file .env.production exec api npm run admin:create
docker compose -f docker-compose.prod.yml --env-file .env.production exec api npm run accounts:purge -- --dry-run
```

### Local test with Docker Desktop

The stack can be tested on a PC before the server. With `APP_ORIGIN=http://localhost:3000`, the site is at
`http://localhost:3000`: public pages, search, product pages and the comparator work. **Signing in does not**:
in production the session cookie is `Secure`, and the API only sends it over HTTPS. This is intended; the
sign-in is tested once HTTPS is in place (issue #141). Emails go to the Mailpit of the development stack (`docker compose up -d mailpit`, then
`http://localhost:8025`), reached from the container through `host.docker.internal`. The development servers
(`npm run dev`) must be stopped first: they use the same port 3000.

The development stack (`docker-compose.yml`) and the production stack are two different Compose projects:
their containers and volumes are separate.

### Continuous integration

The `Production images` job of `.github/workflows/ci.yml` builds both images, starts the whole stack with
random secrets, then checks that every service is healthy, that the images run without privileges and hold
no `.env` file, no tests and no development dependencies, that the site and the API answer through the web
application, and that the databases publish no port.

### Known limits

- **MySQL certificate not verified**: the connection between the API and MySQL is encrypted with the
  certificate MySQL generates at its first start, without verification (`MYSQL_SSL_CA` is not set). The
  traffic stays inside the internal Docker network, on the same machine.
- **MySQL users allowed from any host (`%`)**: the address of the API container changes at each start.
  The MySQL port is published nowhere and the `data` network is internal, so only the containers of this
  network can try to connect.
