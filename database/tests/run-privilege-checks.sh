#!/bin/sh
# Checks the privileges of the MySQL users created by init/03-users.sh.
# Usage, from the project folder:
#   docker compose exec mysql sh /database/tests/run-privilege-checks.sh

APP_CNF=$(mktemp)
ADMIN_CNF=$(mktemp)
trap 'rm -f "$APP_CNF" "$ADMIN_CNF"' EXIT
printf '[client]\nhost=127.0.0.1\nuser=%s\npassword=%s\n' "$MYSQL_APP_USER" "$MYSQL_APP_PASSWORD" > "$APP_CNF"
printf '[client]\nhost=127.0.0.1\nuser=%s\npassword=%s\n' "$MYSQL_ADMIN_USER" "$MYSQL_ADMIN_PASSWORD" > "$ADMIN_CNF"

failures=0

# check <expected: allowed|refused> <user cnf> <label> <sql>
check() {
  if mysql --defaults-extra-file="$2" "$MYSQL_DATABASE" -e "$4" > /dev/null 2>&1; then
    result=allowed
  else
    result=refused
  fi
  if [ "$result" = "$1" ]; then
    echo "  OK    $3: $result"
  else
    echo "  FAIL  $3: $result (expected: $1)"
    failures=$((failures + 1))
  fi
}

echo "== Application user ($MYSQL_APP_USER)"
check allowed "$APP_CNF" "SELECT" "SELECT COUNT(*) FROM species"
check allowed "$APP_CNF" "INSERT, UPDATE, DELETE" \
  "INSERT INTO specific_need (name) VALUES ('privilege-check');
   UPDATE specific_need SET name = 'privilege-check-2' WHERE name = 'privilege-check';
   DELETE FROM specific_need WHERE name = 'privilege-check-2'"
check refused "$APP_CNF" "CREATE TABLE" "CREATE TABLE privilege_check (id INT)"
check allowed "$ADMIN_CNF" "(setup) CREATE TABLE as admin" "CREATE TABLE IF NOT EXISTS privilege_check (id INT)"
check refused "$APP_CNF" "ALTER TABLE" "ALTER TABLE privilege_check ADD COLUMN extra INT"
check refused "$APP_CNF" "DROP TABLE" "DROP TABLE privilege_check"
check refused "$APP_CNF" "Other database (mysql.user)" "SELECT user FROM mysql.user"
check refused "$APP_CNF" "CREATE USER" "CREATE USER 'privilege_check'@'%' IDENTIFIED BY 'x'"

echo "== Administration user ($MYSQL_ADMIN_USER)"
check allowed "$ADMIN_CNF" "ALTER TABLE" "ALTER TABLE privilege_check ADD COLUMN extra INT"
check allowed "$ADMIN_CNF" "DROP TABLE" "DROP TABLE privilege_check"
check refused "$ADMIN_CNF" "Other database (mysql.user)" "SELECT user FROM mysql.user"
check refused "$ADMIN_CNF" "CREATE USER" "CREATE USER 'privilege_check'@'%' IDENTIFIED BY 'x'"

if [ "$failures" -eq 0 ]; then
  echo "== All privilege checks passed"
else
  echo "== $failures privilege check(s) failed"
  exit 1
fi
