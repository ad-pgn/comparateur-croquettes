# Database

SQL scripts for MySQL and initialisation scripts for MongoDB.
See [docs/data-model/data-dictionary.md](../docs/data-model/data-dictionary.md) and
[docs/data-import.md](../docs/data-import.md) (MongoDB).

| Path | Content |
|---|---|
| `init/01-schema.sql` | Physical schema: 27 tables of the logical data model + `session` (issue #58; `saved_search`: issue #35) |
| `init/02-reference-data.sql` | Reference data: species, food type, life stages, sizes, specific needs, constituents, sellers |
| `init/03-users.sh` | MySQL users (least privilege): application user (data only), administration user (project database only) |
| `catalog/*.json` | Catalogue data: the 61 selected products, one file per brand, with sources and price records (issue #96, see [catalog/README.md](catalog/README.md)) |
| `mongo-init/01-app-user.js` | MongoDB application user (least privilege): documents of `opff_imports` only (issue #61) |
| `mongo-init/02-opff-imports.js` | Collection `opff_imports`: `$jsonSchema` validator and indexes |
| `tests/schema-checks.sql` | Constraint checks (statements marked "must fail" are expected to raise an error) |
| `tests/run-schema-checks.sh` | Builds a temporary database twice from `init/`, runs the checks, drops the database; fails unless exactly the statements marked "must fail" raise an error |
| `tests/run-privilege-checks.sh` | Checks what each MySQL user can and cannot do |
| `tests/run-mongo-checks.sh`, `tests/mongo-checks.js` | Checks the MongoDB validator, indexes and application user privileges |

Scripts in `init/` (MySQL) and `mongo-init/` (MongoDB) run automatically when the container starts with an empty volume.
Every check script exits with an error code when a check fails: the CI workflow runs them on each pull request.
The MySQL scripts drop and recreate every table: development use only.

```powershell
docker compose down -v; docker compose up -d                       # rebuild both databases
docker compose exec mysql sh /database/tests/run-schema-checks.sh  # MySQL constraint checks
docker compose exec mongo sh /database/tests/run-mongo-checks.sh   # MongoDB checks
```

## Users

| Database | User | Privileges | Used by |
|---|---|---|---|
| MySQL | `MYSQL_APP_USER` (`cc_app`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on the project database | API |
| MySQL | `MYSQL_ADMIN_USER` (`cc_admin`) | All privileges on the project database only (no user management, no other database) | Structure and import scripts |
| MongoDB | `MONGO_APP_USER` (`cc_app`) | Role `ccApp`: `find`, `insert`, `update`, `remove` on `opff_imports` only | API |
| MongoDB | `MONGO_ROOT_USERNAME` | Root (initialisation scripts only) | `mongo-init/` scripts |

Credentials come from `.env`. The scripts can be replayed on an existing database (passwords and privileges are updated):

```powershell
docker compose exec mysql bash /database/init/03-users.sh
docker compose exec mysql sh /database/tests/run-privilege-checks.sh
docker compose exec mongo sh -c 'for f in /database/mongo-init/*.js; do mongosh --quiet -u "$MONGO_INITDB_ROOT_USERNAME" -p "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin "$MONGO_INITDB_DATABASE" "$f"; done'
```
