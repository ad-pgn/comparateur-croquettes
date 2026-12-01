# Database

SQL scripts for MySQL and the MongoDB initialisation script.
See [docs/data-model/data-dictionary.md](../docs/data-model/data-dictionary.md).

| Path | Content |
|---|---|
| `init/01-schema.sql` | Physical schema: 26 tables of the logical data model + `session` (issue #58) |
| `init/02-reference-data.sql` | Reference data: species, food type, life stages, sizes, specific needs, constituents, sellers |
| `tests/schema-checks.sql` | Constraint checks (statements marked "must fail" are expected to raise an error) |
| `tests/run-schema-checks.sh` | Builds a temporary database twice from `init/`, runs the checks, drops the database |
| `init/03-users.sh` | MySQL users (least privilege): application user (data only), administration user (project database only) |
| `tests/run-privilege-checks.sh` | Checks what each user can and cannot do |

Scripts in `init/` run automatically when the MySQL container starts with an empty volume.
They drop and recreate every table: development use only.

```powershell
docker compose down -v; docker compose up -d                   # rebuild the database
docker compose exec mysql sh /database/tests/run-schema-checks.sh  # run the checks
```

## Users

| User | Privileges | Used by |
|---|---|---|
| `MYSQL_APP_USER` (`cc_app`) | `SELECT`, `INSERT`, `UPDATE`, `DELETE` on the project database | API |
| `MYSQL_ADMIN_USER` (`cc_admin`) | All privileges on the project database only (no user management, no other database) | Structure and import scripts |

Credentials come from `.env`. The script also runs on an existing database:

```powershell
docker compose exec mysql bash /database/init/03-users.sh
docker compose exec mysql sh /database/tests/run-privilege-checks.sh
```