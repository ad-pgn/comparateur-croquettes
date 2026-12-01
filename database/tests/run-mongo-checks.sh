#!/bin/sh
# Checks the opff_imports collection and the privileges of the MongoDB application user.
# Usage, from the project folder:
#   docker compose exec mongo sh /database/tests/run-mongo-checks.sh

mongosh --quiet \
  --username "$MONGO_INITDB_ROOT_USERNAME" \
  --password "$MONGO_INITDB_ROOT_PASSWORD" \
  --authenticationDatabase admin \
  "$MONGO_INITDB_DATABASE" /database/tests/mongo-checks.js
