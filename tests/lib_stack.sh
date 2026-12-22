# Sourced by the test runners. Starts a throwaway Postgres (+ PostgREST) with the migration and seed loaded.
# Exports: DIR PGPORT APIPORT SECRET RUN PSQL; sets a cleanup trap.
PGBIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1 || true)
[ -n "$PGBIN" ] && export PATH="$PGBIN:$PATH"
command -v initdb >/dev/null || { echo "PostgreSQL server binaries not found"; exit 1; }
PGRST_BIN=${POSTGREST_BIN:-$(command -v postgrest || true)}
[ -x "${PGRST_BIN:-}" ] || { echo "postgrest binary not found. Set POSTGREST_BIN=/path/to/postgrest (https://github.com/PostgREST/postgrest/releases)"; exit 1; }

DIR=$(mktemp -d); PGPORT=${PGTEST_PORT:-54330}; APIPORT=${PGRST_PORT:-54331}
SECRET=local-test-secret-local-test-secret-1234
PIDS=""
cp "$PGRST_BIN" "$DIR/postgrest" && PGRST_BIN="$DIR/postgrest"   # reachable by the postgres user when run as root
if [ "$(id -u)" = 0 ]; then chown -R postgres "$DIR"; RUN="runuser -u postgres --"; else RUN=""; fi
cleanup() {
  set +e
  for p in $PIDS; do pkill -P "$p" 2>/dev/null; kill "$p" 2>/dev/null; done
  $RUN pg_ctl -D "$DIR/data" stop -m immediate >/dev/null 2>&1; rm -rf "$DIR"; true
}
trap cleanup EXIT

$RUN initdb -D "$DIR/data" -A trust >/dev/null
$RUN pg_ctl -D "$DIR/data" -o "-p $PGPORT -k $DIR" -l "$DIR/log" -w start >/dev/null
PSQL="psql -h $DIR -p $PGPORT -U postgres -v ON_ERROR_STOP=1 -q -t -A -d postgres"
$RUN $PSQL -f supabase/tests/stub_supabase.sql
$RUN $PSQL -f supabase/migrations/0001_schema.sql
$RUN $PSQL -f supabase/seed.sql
$RUN $PSQL -c "create role authenticator login noinherit; grant anon, authenticated to authenticator;"

PGRST_DB_URI="postgresql://authenticator@/postgres?host=$DIR&port=$PGPORT" PGRST_DB_SCHEMAS=public \
PGRST_DB_ANON_ROLE=anon PGRST_JWT_SECRET=$SECRET PGRST_SERVER_PORT=$APIPORT PGRST_SERVER_HOST=127.0.0.1 \
  $RUN "$PGRST_BIN" > "$DIR/postgrest.log" 2>&1 &
PIDS="$!"
for _ in $(seq 1 50); do curl -fs "http://127.0.0.1:$APIPORT/" >/dev/null 2>&1 && break; sleep 0.2; done
curl -fs "http://127.0.0.1:$APIPORT/" >/dev/null || { cat "$DIR/postgrest.log"; exit 1; }
