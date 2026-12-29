#!/usr/bin/env bash
# shellcheck disable=SC2016 # The text in single quotes is expanded by the shell of the container, not here.
# Backup of both databases of the production stack (issue #144, docs/deployment.md, section 5).
# Run every day by cron (ops/crontab.example). Usage, on the server:
#   bash ops/backup.sh
# Settings (environment variables):
#   BACKUP_DIR  folder of the backups (default: ~/backups/comparateur-croquettes)
#   KEEP_DAYS   days of history kept (default: 7)
#
# Creates mysql-<date>-<time>.sql.gz (mysqldump) and mongo-<date>-<time>.archive.gz (mongodump), checks them,
# then deletes the backups older than KEEP_DAYS days. A backup is written to a .part file and only renamed once
# complete and checked: an interrupted backup never replaces a good one, and nothing is deleted after a failure.

# shellcheck source=ops/lib.sh
source "$(dirname "$0")/lib.sh"

KEEP_DAYS="${KEEP_DAYS:-7}"
case "$KEEP_DAYS" in '' | *[!0-9]* | 0) fail "KEEP_DAYS must be a number of days, at least 1." ;; esac

umask 077
mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"
stamp="$(date '+%Y%m%d-%H%M%S')"
mysql_file="$BACKUP_DIR/mysql-$stamp.sql.gz"
mongo_file="$BACKUP_DIR/mongo-$stamp.archive.gz"
finish() {
  local status=$?
  rm -f "$mysql_file.part" "$mongo_file.part"
  [ "$status" -eq 0 ] || log "ERROR: backup failed (exit code $status): no file of the history deleted" >&2
}
trap finish EXIT

size() { du -h "$1" | cut -f1; }

# --- MySQL: the project database, structure and data, in one consistent transaction ---
# The administration user only has privileges on the project database: --no-tablespaces and
# --skip-masking-policies leave out what needs more (PROCESS privilege; tables of the "mysql" schema for the
# masking policies of MySQL Enterprise, not used by the project).
log "MySQL: backup started"
compose exec -T mysql sh -c "$MYSQL_IN_CONTAINER"' mysqldump --defaults-extra-file="$cnf" --single-transaction --no-tablespaces --skip-masking-policies --set-gtid-purged=OFF --databases "$MYSQL_DATABASE"' \
  | gzip -9 > "$mysql_file.part"
gzip -t "$mysql_file.part" || fail "MySQL: the compressed file is damaged."
# mysqldump ends a complete dump with this line.
[[ "$(gzip -dc "$mysql_file.part" | tail -n 1)" == "-- Dump completed"* ]] || fail "MySQL: the dump is incomplete."
mv "$mysql_file.part" "$mysql_file"
log "MySQL: $(basename "$mysql_file") ($(size "$mysql_file"))"

# --- MongoDB: the project database (collections, documents, validator, indexes) ---
log "MongoDB: backup started"
compose exec -T mongo sh -c "mongodump --quiet $MONGO_AUTH"' --db "$MONGO_INITDB_DATABASE" --archive' \
  | gzip -9 > "$mongo_file.part"
gzip -t "$mongo_file.part" || fail "MongoDB: the compressed file is damaged."
[ "$(gzip -dc "$mongo_file.part" | wc -c)" -gt 0 ] || fail "MongoDB: the archive is empty."
mv "$mongo_file.part" "$mongo_file"
log "MongoDB: $(basename "$mongo_file") ($(size "$mongo_file"))"

# --- History: only after both backups succeeded ---
# -mtime +N: modified at least N+1 full days ago. With KEEP_DAYS=7, the backups of the last 7 days are kept.
deleted="$(find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'mysql-*.sql.gz' -o -name 'mongo-*.archive.gz' \) \
  -mtime "+$((KEEP_DAYS - 1))" -print -delete | wc -l)"
# Pieces left by a backup that was stopped (server restarted during a backup).
find "$BACKUP_DIR" -maxdepth 1 -type f -name '*.part' -mtime +0 -delete
kept="$(find "$BACKUP_DIR" -maxdepth 1 -type f \( -name 'mysql-*.sql.gz' -o -name 'mongo-*.archive.gz' \) | wc -l)"
log "History: $((deleted)) old file(s) deleted, $((kept)) file(s) kept ($KEEP_DAYS days)"
log "Backup done"
