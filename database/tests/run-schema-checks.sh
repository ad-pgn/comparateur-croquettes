#!/bin/sh
# Builds a temporary database from the scripts in database/init (twice, to check
# that they can be replayed), runs the constraint checks, then drops it.
# Usage, from the project folder:
#   docker compose exec mysql sh /database/tests/run-schema-checks.sh
set -eu

DIR="${DATABASE_DIR:-/database}"
DB=schema_test
CNF=$(mktemp)
ERRORS=$(mktemp)
trap 'rm -f "$CNF" "$ERRORS"' EXIT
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
run --force --table "$DB" < "$DIR/tests/schema-checks.sql" 2> "$ERRORS" || true
cat "$ERRORS"

run -e "DROP DATABASE $DB;"
echo "== Temporary database dropped"

# Every statement marked "must fail" must raise exactly one error, and no other statement may fail.
expected=$(grep -c '^-- must fail:' "$DIR/tests/schema-checks.sql")
actual=$(grep -c '^ERROR' "$ERRORS" || true)
if [ "$actual" -ne "$expected" ]; then
  echo "== FAIL: $actual error(s) raised, $expected expected" >&2
  exit 1
fi
echo "== All schema checks passed ($expected expected errors raised)"
