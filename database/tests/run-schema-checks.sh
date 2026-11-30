#!/bin/sh
# Builds a temporary database from the scripts in database/init (twice, to check
# that they can be replayed), runs the constraint checks, then drops it.
# Usage, from the project folder:
#   docker compose exec mysql sh /database/tests/run-schema-checks.sh
set -eu

DIR="${DATABASE_DIR:-/database}"
DB=schema_test
CNF=$(mktemp)
trap 'rm -f "$CNF"' EXIT
printf '[client]\nuser=root\npassword=%s\n' "${MYSQL_ROOT_PASSWORD:-}" > "$CNF"
run() { mysql --defaults-extra-file="$CNF" "$@"; }

run -e "DROP DATABASE IF EXISTS $DB; CREATE DATABASE $DB;"

for pass in 1 2; do
  echo "== Run $pass: init scripts"
  for file in "$DIR"/init/*.sql; do
    echo "   $file"
    run "$DB" < "$file"
  done
done

echo "== Constraint checks (the errors listed are expected: statements marked 'must fail')"
run --force --table "$DB" < "$DIR/tests/schema-checks.sql" || true

run -e "DROP DATABASE $DB;"
echo "== Done: temporary database dropped"
