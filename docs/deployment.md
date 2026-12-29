# Deployment

How comparateur-croquettes runs in production, and how to install it again from scratch. This document
grows with milestone M8: each issue adds its section. It never holds a secret or the address of the server.

| Section | Issue |
|---|---|
| 1. Production architecture | #140 |
| 2. Server | #139 (to be written) |
| 3. Production stack | #140 |
| 4. HTTPS and reverse proxy | #141 |
| 5. Scheduled tasks: backups and purge | #144 |

## 1. Production architecture

A single virtual machine runs every part of the site in Docker containers, described in one file,
`docker-compose.prod.yml`:

```mermaid
flowchart LR
    browser["Browser"] -- "HTTPS, ports 80 and 443" --> caddy
    subgraph app ["network app"]
        caddy["caddy<br/>reverse proxy, HTTPS"]
        web["web<br/>Next.js, standalone server"]
        api["api<br/>Express"]
    end
    caddy -- "/api/*" --> api
    caddy -- "everything else" --> web
    subgraph data ["network data (internal)"]
        mysql[("mysql<br/>MySQL 9.7")]
        mongo[("mongo<br/>MongoDB 8")]
    end
    web -- "server-side rendering" --> api
    api --> mysql
    api --> mongo
    api -- "internet: Open Pet Food Facts, SMTP" --> internet(("Internet"))
```

- **One origin for the browser** (docs/architecture.md, section 2): Caddy, the only service published on
  the host, sends `/api/*` to the API and everything else to Next.js.
- **The databases are on an internal network**: no published port, no internet access. Only the API
  reaches them, with its application users (least privilege, `database/init/03-users.sh`).
- **The images are built on the machine that runs them.** The server has an Arm64 processor and a
  PC an x86-64 one: building on the spot gives the right native modules (argon2, sharp) without
  cross-compiling.

## 2. Server

To be written with issue #139: creation of the virtual machine, SSH access, firewall, automatic security
updates, Docker.

Already expected by the other sections: a user `deploy` (member of the `docker` group), the repository cloned in
`/home/deploy/comparateur-croquettes`, and the time zone of the server set to `Europe/Paris` (times of the
scheduled tasks, section 5).

## 3. Production stack

### Files

| File | Role |
|---|---|
| `api/Dockerfile` | Image of the API: production dependencies only, run as the `node` user |
| `web/Dockerfile` | Image of the web application: Next.js standalone server, run as the `node` user |
| `api/Dockerfile.dockerignore`, `web/Dockerfile.dockerignore` | Files sent to each build: everything is left out, then only what the image needs is let in |
| `docker-compose.prod.yml` | The five services, their networks, volumes, health checks and start order |
| `caddy/Caddyfile` | HTTPS, routing of `/api/*` and security headers (section 4) |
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

The whole stack can be tested on a PC before the server, with the values of `.env.production.example`:
the site is at `https://comparateur.localhost` (section 4). Emails go to the Mailpit of the development
stack (`docker compose up -d mailpit`, then `http://localhost:8025`), reached from the container through
`host.docker.internal`.

The development stack (`docker-compose.yml`) and the production stack are two different Compose projects:
their containers and volumes are separate, and they can run at the same time (the production stack only
uses the ports 80 and 443 of the PC).

### Continuous integration

The `Production images` job of `.github/workflows/ci.yml` builds both images, starts the whole stack with
random secrets, then checks that:

- every service is healthy;
- the images run without privileges and hold no `.env` file, no tests and no development dependencies;
- the site and the API answer through Caddy over HTTPS, and HTTP is redirected to HTTPS;
- the security headers are sent, and the API keeps its own Content Security Policy;
- a member account created through Caddy gets a `Secure` and `HttpOnly` session cookie that opens the session;
- only Caddy publishes ports on the host.

### Known limits

- **MySQL certificate not verified**: the connection between the API and MySQL is encrypted with the
  certificate MySQL generates at its first start, without verification (`MYSQL_SSL_CA` is not set). The
  traffic stays inside the internal Docker network, on the same machine.
- **MySQL users allowed from any host (`%`)**: the address of the API container changes at each start.
  The MySQL port is published nowhere and the `data` network is internal, so only the containers of this
  network can try to connect.

## 4. HTTPS and reverse proxy

[Caddy](https://caddyserver.com/) is the only entry of the site: it receives every request on ports 80 and 443,
gets and renews the HTTPS certificate by itself, and sends each request to the right container. Its whole
configuration is `caddy/Caddyfile`.

### Routing

| Path | Sent to |
|---|---|
| `/api/*` | `api:3001` (Express) |
| everything else | `web:3000` (Next.js) |
| any `http://` address | redirected to `https://` (308) |

The browser only knows one origin: the session cookie needs no cross-site setting and no CORS configuration
exists (docs/architecture.md, section 2).

### Certificate

The name of the site is `SITE_ADDRESS` in `.env.production`; `APP_ORIGIN` is the same name with `https://`.

| `SITE_ADDRESS` | Certificate |
|---|---|
| A public name (server), e.g. a DuckDNS subdomain | Let's Encrypt, obtained and renewed automatically; ports 80 and 443 must be reachable from the internet |
| `comparateur.localhost` (test on a PC) | Caddy's own local authority: the browser warns that the certificate is not trusted |

Browsers send every `*.localhost` name to the computer itself. A name of its own, rather than `localhost`,
keeps the HTTPS rules received during the test (HSTS) away from `http://localhost:3000`, used in development.

Certificates and keys are kept in the `caddy-data` volume, so they are not requested again at each start
(Let's Encrypt limits the number of certificates per week).

### Address of the visitor

Behind Caddy, every request reaches the API from the Caddy container. Caddy writes the address of the visitor
in `X-Forwarded-For` and the scheme in `X-Forwarded-Proto`; in production the API trusts exactly one proxy
(`trust proxy` set to 1, `api/src/app.js`), so:

- the rate limiters count each visitor by its own address, not the address of Caddy;
- an address a visitor adds himself in `X-Forwarded-For` is ignored: only the last one, written by Caddy, counts;
- the API sees HTTPS and sends the `Secure` session cookie.

Unit tests: `api/tests/rate-limit.test.js` (address behind the proxy). The CI checks the cookie through Caddy.

### Security headers

Added by Caddy to every response that does not already have them. The API sets its own with helmet, which
are kept: for example, its Content Security Policy is stricter than the one of the pages.

| Header | Value | Purpose |
|---|---|---|
| `Strict-Transport-Security` | `max-age=31536000` | HTTPS only for one year, without trying HTTP first |
| `Content-Security-Policy` | everything from the site itself (`'self'`), no frame, no plugin | Limits the damage of an injected script |
| `X-Content-Type-Options` | `nosniff` | The browser follows the declared type of each file |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Other sites only see the origin, never the path (the reset page sends nothing, `next.config.js`) |
| `Permissions-Policy` | camera, microphone, location, payment, USB refused | Features the site never uses |
| `X-Frame-Options` | `DENY` | The site cannot be shown inside another site (clickjacking) |
| `Cross-Origin-Opener-Policy` | `same-origin` | A page opened by another site cannot reach this one |

The `Server` header is removed from every HTTPS response: the server does not advertise its software. The
only exception is the redirection from HTTP to HTTPS, made by Caddy before any configuration of the site, which
still says `Server: Caddy` (without a version) and carries no content.

The Content Security Policy allows inline scripts and styles (`'unsafe-inline'`): Next.js writes the data of
each page in inline scripts, and `next/image` an inline style. The stricter form, with a nonce for each
request, would make every page dynamic and lose the pages built in advance. Every other source stays limited
to the site itself, which is what blocks loading a script from another site. Checked in a browser on the main
pages: no violation reported.

### Hardening of the containers

| Container | Measure |
|---|---|
| `caddy` | Runs as root to open ports 80 and 443, with every other privilege of root removed (`cap_drop: ALL`, `cap_add: NET_BIND_SERVICE`) |
| `caddy`, `api`, `web` | `no-new-privileges`: no process can gain privileges through a setuid program |
| `api`, `web` | User `node`, files owned by `root` (section 3) |

## 5. Scheduled tasks: backups and purge

The scripts of `ops/` run on the server, from any folder: they work from the root of the repository and use the
production stack through `docker compose`. The commands that need a password run inside the database containers,
with the credentials of the containers' own environment: no password goes through the command line of the server.

| Script | Role |
|---|---|
| `ops/backup.sh` | Backup of MySQL and MongoDB, checked, then history of 7 days |
| `ops/restore.sh mysql\|mongo FILE` | Restore of one database from a backup (asks to type the name of the project) |
| `ops/restore-test.sh` | Backup, restore into a copy of the databases, comparison with production |
| `ops/db-summary.sh` | Number of rows of each table and documents of each collection, sorted |
| `ops/purge-accounts.sh [--dry-run]` | Purge of the member accounts without login for 3 years (issue #134) |
| `ops/crontab.example` | The cron table of the user `deploy` |

### Backups

`bash ops/backup.sh`, every day at 03:17:

| Database | Tool | File |
|---|---|---|
| MySQL | `mysqldump --single-transaction` (a consistent copy, without stopping the site), with the administration user of the project database | `mysql-<date>-<time>.sql.gz` |
| MongoDB | `mongodump --archive` of the project database (documents, validator, indexes) | `mongo-<date>-<time>.archive.gz` |

- **Folder**: `~/backups/comparateur-croquettes` (`BACKUP_DIR`), mode `700`; files mode `600` (`umask 077`):
  readable by the user `deploy` only, because they hold personal data (accounts, password hashes, sessions).
- **Checks before keeping a backup**: the compressed file is complete, the MySQL dump ends with
  `-- Dump completed`, the MongoDB archive is not empty. A backup is written to a `.part` file and only renamed
  once checked.
- **History**: after both backups succeeded, the files older than 7 days (`KEEP_DAYS`) are deleted. After a
  failure nothing is deleted, and the log says `ERROR`.
- **Size**: a few tens of kilobytes per backup for the current data: 7 days of history take less than 1 MB.

### Restore

```bash
docker compose -f docker-compose.prod.yml --env-file .env.production stop api   # no write during the restore
bash ops/restore.sh mysql ~/backups/comparateur-croquettes/mysql-<date>-<time>.sql.gz
bash ops/restore.sh mongo ~/backups/comparateur-croquettes/mongo-<date>-<time>.archive.gz
docker compose -f docker-compose.prod.yml --env-file .env.production start api
```

The tables and collections of the backup replace the current ones. The sessions are restored too: a member logged
in after the backup must log in again.

**Restore test on a copy**: `bash ops/restore-test.sh` backs up production, starts a copy of the two databases in a
Compose project of its own (`comparateur-croquettes-restore-test`: its own containers and volumes, no published
port), restores the new backups into it, and compares the number of rows of every table and documents of every
collection with production. It ends with `Restore test passed` or lists the differences, then deletes the copy.
Run on a quiet moment (a change on the site between the backup and the count shows as a difference), at least
after each change of the schema and once a month. The CI runs it on every pull request (`Production images` job).

### Purge of the inactive accounts

`bash ops/purge-accounts.sh`, every month on the 1st at 04:23, runs `scripts/purge-accounts.js` in the API container:
member accounts without login for 3 years are deleted with their data (issue #134, ENF-02). Its log only holds a
number and a date, for example `0 member account(s) without login since 2023-12-29 (3 years) deleted.`
`--dry-run` shows the number without deleting.

### Scheduling

```bash
mkdir -p ~/logs && chmod 700 ~/logs
crontab ops/crontab.example
crontab -l
```

| Task | When | Log |
|---|---|---|
| Backup | every day, 03:17 | `~/logs/backup.log` |
| Purge | every month, the 1st, 04:23 | `~/logs/purge-accounts.log` |

Each run appends a few lines with the date and time. To check the last runs: `tail ~/logs/backup.log`.

### Known limits

- **The backups stay on the server.** They protect against a mistake or damaged data, not against the loss of the
  server itself. Improvement: copy them every day to a storage outside the server (for example the free Object
  Storage of Oracle Cloud, or an encrypted copy on another computer).
- **The logs grow slowly** (a few lines a day): `logrotate` can limit them later.
