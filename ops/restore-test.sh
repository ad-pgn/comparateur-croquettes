#!/usr/bin/env bash
# Restore test on a copy (issue #144): proves that the backups can be restored, without touching production.
# Usage, on the server or on a PC with the production stack running:
#   bash ops/restore-test.sh
#
# 1. Backs up the production stack (ops/backup.sh) and counts its rows and documents (ops/db-summary.sh).
# 2. Starts a copy of the two databases only, in a Compose project of its own ("comparateur-croquettes-restore-test":
#    its own containers, volumes and internal network, no published port).
# 3. Restores the two new backups into the copy, counts again, and compares: the test fails on any difference.
# 4. Deletes the copy and its volumes (KEEP_COPY=1 keeps it, to look at it).
#
# Run it on a quiet moment: a change made on the site between the backup and the count shows as a difference.

# shellcheck source=ops/lib.sh
source "$(dirname "$0")/lib.sh"

COPY_PROJECT="comparateur-croquettes-restore-test"
summary_before="$(mktemp)"
summary_after="$(mktemp)"

remove_copy() {
  rm -f "$summary_before" "$summary_after"
  if [ "${KEEP_COPY:-0}" != 1 ]; then
    PROJECT="$COPY_PROJECT" compose down --volumes --remove-orphans > /dev/null 2>&1 || true
  fi
}
trap remove_copy EXIT

log "Restore test: backup of the production stack"
before_backup="$(date '+%s')"
bash ops/backup.sh
bash ops/db-summary.sh > "$summary_before"

# The two files written by this backup: the newest of each kind.
newest() { find "$BACKUP_DIR" -maxdepth 1 -type f -name "$1" -newermt "@$before_backup" | sort | tail -n 1; }
mysql_file="$(newest 'mysql-*.sql.gz')"
mongo_file="$(newest 'mongo-*.archive.gz')"
[ -n "$mysql_file" ] && [ -n "$mongo_file" ] || fail "Restore test: the new backups were not found in $BACKUP_DIR."

log "Restore test: start of a copy of the databases (project \"$COPY_PROJECT\")"
PROJECT="$COPY_PROJECT" compose --progress quiet up --detach --wait --wait-timeout 180 mysql mongo

PROJECT="$COPY_PROJECT" bash ops/restore.sh mysql "$mysql_file" --yes
PROJECT="$COPY_PROJECT" bash ops/restore.sh mongo "$mongo_file" --yes
PROJECT="$COPY_PROJECT" bash ops/db-summary.sh > "$summary_after"

tables="$(grep -c '^mysql ' "$summary_before" || true)"
collections="$(grep -c '^mongo ' "$summary_before" || true)"
if diff "$summary_before" "$summary_after"; then
  log "Restore test passed: $tables table(s) and $collections collection(s), same numbers in the copy"
else
  fail "Restore test failed: the copy differs from production (lines above: < production, > copy)."
fi
