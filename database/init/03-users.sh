#!/bin/bash
# Creates the MySQL users of the application (least privilege).
#
# - application user: reads and writes data only, cannot change the structure;
# - administration user: structure and import scripts, on the project database only.
#
# Run automatically by the MySQL image at first start, after 01-schema.sql and
# 02-reference-data.sql (credentials come from .env, through docker-compose.yml).
# Can also be run on an existing database:
#   docker compose exec mysql bash /database/init/03-users.sh
#
# Passwords must not contain a single quote.

: "${MYSQL_DATABASE:?MYSQL_DATABASE is not set}"
: "${MYSQL_APP_USER:?MYSQL_APP_USER is not set}"
: "${MYSQL_APP_PASSWORD:?MYSQL_APP_PASSWORD is not set}"
: "${MYSQL_ADMIN_USER:?MYSQL_ADMIN_USER is not set}"
: "${MYSQL_ADMIN_PASSWORD:?MYSQL_ADMIN_PASSWORD is not set}"

# Host allowed to connect. '%' in development: the MySQL port is only published
# on 127.0.0.1 (docker-compose.yml). In production, the API server address.
DB_USER_HOST="${MYSQL_USER_HOST:-%}"

# In GRANT statements, "_" is a wildcard in database names: escape it so that the
# privileges apply to the project database only.
DB_GRANT_NAME="${MYSQL_DATABASE//_/\\_}"

# The image entrypoint provides docker_process_sql; outside it, connect as root.
if ! declare -F docker_process_sql > /dev/null; then
  docker_process_sql() {
    local cnf
    cnf=$(mktemp)
    printf '[client]\nuser=root\npassword=%s\n' "${MYSQL_ROOT_PASSWORD:-}" > "$cnf"
    mysql --defaults-extra-file="$cnf" "$@"
    local status=$?
    rm -f "$cnf"
    return $status
  }
fi

docker_process_sql --database=mysql <<EOSQL || { echo "MySQL users: creation failed" >&2; exit 1; }
CREATE USER IF NOT EXISTS '${MYSQL_APP_USER}'@'${DB_USER_HOST}' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
ALTER USER '${MYSQL_APP_USER}'@'${DB_USER_HOST}' IDENTIFIED BY '${MYSQL_APP_PASSWORD}';
GRANT SELECT, INSERT, UPDATE, DELETE ON \`${DB_GRANT_NAME}\`.* TO '${MYSQL_APP_USER}'@'${DB_USER_HOST}';

CREATE USER IF NOT EXISTS '${MYSQL_ADMIN_USER}'@'${DB_USER_HOST}' IDENTIFIED BY '${MYSQL_ADMIN_PASSWORD}';
ALTER USER '${MYSQL_ADMIN_USER}'@'${DB_USER_HOST}' IDENTIFIED BY '${MYSQL_ADMIN_PASSWORD}';
GRANT ALL PRIVILEGES ON \`${DB_GRANT_NAME}\`.* TO '${MYSQL_ADMIN_USER}'@'${DB_USER_HOST}';
EOSQL

echo "MySQL users created: ${MYSQL_APP_USER} (data only), ${MYSQL_ADMIN_USER} (project database)"
