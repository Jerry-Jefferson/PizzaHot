#!/bin/bash

set -euo pipefail

echo "Creating service schemas in database: $POSTGRES_DB"
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" \
  -f /scripts/postgres/create-schemas.sql

echo "All service schemas ready."
