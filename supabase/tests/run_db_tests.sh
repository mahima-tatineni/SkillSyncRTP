#!/usr/bin/env bash
# Spins up a throwaway local PostgreSQL, applies the migration + seed, runs RLS/RPC tests.
# Requires PostgreSQL 14+ server binaries. Usage: npm run test:db
set -euo pipefail
cd "$(dirname "$0")/../.."
PGBIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
[ -n "$PGBIN" ] && export PATH="$PGBIN:$PATH"
command -v initdb >/dev/null || { echo "PostgreSQL server binaries not found"; exit 1; }
DIR=$(mktemp -d); PORT=${PGTEST_PORT:-54329}
if [ "$(id -u)" = 0 ]; then chown -R postgres "$DIR"; RUN="runuser -u postgres --"; else RUN=""; fi
cleanup() { set +e; $RUN pg_ctl -D "$DIR/data" stop -m immediate >/dev/null 2>&1; rm -rf "$DIR"; true; }
trap cleanup EXIT
$RUN initdb -D "$DIR/data" -A trust >/dev/null
$RUN pg_ctl -D "$DIR/data" -o "-p $PORT -k $DIR" -l "$DIR/log" -w start >/dev/null
PSQL="psql -h $DIR -p $PORT -U postgres -v ON_ERROR_STOP=1 -q -t -A -d postgres"
$RUN $PSQL -f supabase/tests/stub_supabase.sql
$RUN $PSQL -f supabase/migrations/0001_schema.sql
$RUN $PSQL -f supabase/seed.sql
$RUN $PSQL -f supabase/seed.sql   # re-runnable
$RUN $PSQL -o /dev/null -f supabase/tests/rls_test.sql
