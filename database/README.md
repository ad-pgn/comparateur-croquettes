# Database

SQL scripts for MySQL and the MongoDB initialisation script.
See [docs/data-model/data-dictionary.md](../docs/data-model/data-dictionary.md).

| Path | Content |
|---|---|
| `init/01-schema.sql` | Physical schema: 26 tables of the logical data model + `session` (issue #58) |
| `init/02-reference-data.sql` | Reference data: species, food type, life stages, sizes, specific needs, constituents, sellers |
| `tests/schema-checks.sql` | Constraint checks (statements marked "must fail" are expected to raise an error) |
| `tests/run-schema-checks.sh` | Builds a temporary database twice from `init/`, runs the checks, drops the database |

Scripts in `init/` run automatically when the MySQL container starts with an empty volume.
They drop and recreate every table: development use only.

```powershell
docker compose down -v; docker compose up -d                   # rebuild the database
docker compose exec mysql sh /database/tests/run-schema-checks.sh  # run the checks
```