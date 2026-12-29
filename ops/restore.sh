#!/usr/bin/env bash
# shellcheck disable=SC2016 # The text in single quotes is expanded by the shell of the container, not here.
# Restores one database of the production stack from a backup of ops/backup.sh (issue #144).
# Usage:
#   bash ops/restore.sh mysql ~/backups/comparateur-croquettes/mysql-20261229-031700.sql.gz
#   bash ops/restore.sh mongo ~/backups/comparateur-croquettes/mongo-20261229-031700.archive.gz
# Options:
#   --yes        no confirmation (restore-test.sh, on a copy only)
# Settings: PROJECT, the Compose project to restore into (default: the production stack).
#
# The current content of the database is replaced by the one of the backup: tables and collections of the backup
# are dropped and created again. Stop the API first on the production stack, so that no request writes during the
# restore: docker compose -f docker-compose.prod.yml --env-file .env.production stop api

# shellcheck source=ops/lib.sh
source "$(dirname "$0")/lib.sh"

usage() { fail "Usage: bash ops/restore.sh mysql|mongo FILE [--yes]"; }
[ $# -ge 2 ] || usage
database="$1"
file="$2"
confirm=true
[ "${3:-}" = "--yes" ] && confirm=false
[ -f "$file" ] || fail "$file not found."
gzip -t "$file" || fail "$file is damaged."

case "$database" in
  mysql) [[ "$(basename "$file")" == mysql-*.sql.gz ]] || fail "$file is not a MySQL backup." ;;
  mongo) [[ "$(basename "$file")" == mongo-*.archive.gz ]] || fail "$file is not a MongoDB backup." ;;
  *) usage ;;
esac

if $confirm; then
  echo "The $database database of the project \"$PROJECT\" will be replaced by $(basename "$file")."
  read -r -p "Type the name of the project to confirm: " answer
  [ "$answer" = "$PROJECT" ] || fail "Not confirmed: nothing restored."
fi

log "$database: restore of $(basename "$file") into \"$PROJECT\" started"
if [ "$database" = mysql ]; then
  # The dump creates the database if needed, then drops and recreates each table (foreign keys checked after).
  gzip -dc "$file" | compose exec -T mysql sh -c "$MYSQL_IN_CONTAINER"' mysql --defaults-extra-file="$cnf"'
else
  # --drop: each collection of the backup replaces the current one, with its validator and indexes.
  gzip -dc "$file" | compose exec -T mongo sh -c "mongorestore --quiet $MONGO_AUTH"' --archive --drop --nsInclude "$MONGO_INITDB_DATABASE.*"'
fi
log "$database: restore done"
