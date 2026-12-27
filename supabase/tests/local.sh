#!/bin/sh
# Builds a throwaway database, runs the migrations and the database tests, then removes it.
# Needs Postgres 16 or newer. Never touches the real database.
set -e
cd "$(dirname "$0")/.."
export PGHOST="${PGHOST:-/var/run/postgresql}" PGDATABASE="nightlife_test_$$"
createdb "$PGDATABASE"; trap 'dropdb --if-exists "$PGDATABASE"' EXIT
for f in tests/stub.sql migrations/*first_version.sql migrations/*venues.sql; do psql -qX -v ON_ERROR_STOP=1 -f "$f" > /dev/null; done
cd ../mobile && DATABASE_TESTS=1 npx vitest run tests/database.test.ts
