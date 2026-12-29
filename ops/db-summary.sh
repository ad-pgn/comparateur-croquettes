#!/usr/bin/env bash
# shellcheck disable=SC2016 # The text in single quotes is expanded by the shell of the container, not here.
# Number of rows of each MySQL table and of documents of each MongoDB collection of the project databases
# (issue #144): one sorted line each, so that two summaries can be compared with diff (restore-test.sh).
# Usage: bash ops/db-summary.sh        Settings: PROJECT (default: the production stack)
# Only numbers and names of tables are written: no personal data.

# shellcheck source=ops/lib.sh
source "$(dirname "$0")/lib.sh"

# MySQL: the list of the tables, then a COUNT(*) for each (exact, unlike the estimates of information_schema).
compose exec -T mysql sh -c "$MYSQL_IN_CONTAINER"' sql() { mysql --defaults-extra-file="$cnf" --batch --skip-column-names "$MYSQL_DATABASE" -e "$1" < /dev/null; }; sql "SHOW FULL TABLES WHERE Table_type = '"'BASE TABLE'"'" | while read -r table kind; do printf "mysql %s %s\n" "$table" "$(sql "SELECT COUNT(*) FROM \`$table\`")"; done' | sort

compose exec -T mongo sh -c "mongosh --quiet $MONGO_AUTH"' "$MONGO_INITDB_DATABASE" --eval "db.getCollectionNames().forEach((name) => print(\"mongo \" + name + \" \" + db.getCollection(name).countDocuments()))"' | sort
