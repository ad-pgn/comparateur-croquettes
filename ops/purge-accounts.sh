#!/usr/bin/env bash
# Purge of the member accounts without login for 3 years (issues #134 and #144), in the API container of the
# production stack. Run every month by cron (ops/crontab.example). Usage:
#   bash ops/purge-accounts.sh             deletes the accounts
#   bash ops/purge-accounts.sh --dry-run   shows how many accounts would be deleted, deletes nothing
# The output only holds numbers and a date: no email address is written in the log.

# shellcheck source=ops/lib.sh
source "$(dirname "$0")/lib.sh"

log "Purge of the inactive accounts started"
# Node is run directly, not through npm: no npm message in the log.
output="$(compose exec -T api node scripts/purge-accounts.js "$@" 2>&1)" || {
  log "$output"
  fail "Purge not done."
}
log "$output"
