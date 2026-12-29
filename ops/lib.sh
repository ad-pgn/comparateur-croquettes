# shellcheck shell=bash
# shellcheck disable=SC2016,SC2034 # Text expanded inside the containers; variables used by the scripts that source it.
# Shared by the scripts of ops/ (issue #144): settings, docker compose of the production stack, log lines.
# Not run on its own: each script starts with `source "$(dirname "$0")/lib.sh"`.

set -euo pipefail
# Git Bash on Windows (local test): no conversion of the arguments that look like paths.
export MSYS_NO_PATHCONV=1

# The scripts work from the root of the repository, wherever they are started from (cron starts them from $HOME).
REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$REPO_DIR"

# Compose project: the production stack, or a copy of its databases for a restore test (restore-test.sh).
PROJECT="${PROJECT:-comparateur-croquettes-prod}"
ENV_FILE="${ENV_FILE:-.env.production}"
# Backups: readable by their owner only (umask 077), they hold personal data.
BACKUP_DIR="${BACKUP_DIR:-$HOME/backups/comparateur-croquettes}"

compose() {
  docker compose -p "$PROJECT" -f docker-compose.prod.yml --env-file "$ENV_FILE" "$@"
}

# One line per event, with the date and time: the cron jobs append them to their log file.
log() {
  printf '%s %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"
}

fail() {
  log "ERROR: $*" >&2
  exit 1
}

[ -f "$ENV_FILE" ] || fail "$ENV_FILE not found in $REPO_DIR (see .env.production.example)."

# Commands run inside the database containers, with the credentials of the container's own environment: no
# password goes through the command line of the server. MySQL: the administration user of the project database
# (least privilege, database/init/03-users.sh), from a temporary option file.
# Each command is one line: Git Bash on Windows (local test) passes it to docker.exe unchanged.
MYSQL_IN_CONTAINER='cnf="$(mktemp)"; trap "rm -f \"$cnf\"" EXIT; printf "[client]\nuser=%s\npassword=%s\n" "$MYSQL_ADMIN_USER" "$MYSQL_ADMIN_PASSWORD" > "$cnf";'
MONGO_AUTH='--username "$MONGO_INITDB_ROOT_USERNAME" --password "$MONGO_INITDB_ROOT_PASSWORD" --authenticationDatabase admin'
