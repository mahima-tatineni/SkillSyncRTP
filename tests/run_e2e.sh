#!/usr/bin/env bash
# Full browser test: local Postgres + PostgREST + fake auth gateway + `next dev` + Playwright.
# Needs Playwright (npm i -D playwright, or globally available) and a postgrest binary. Usage: npm run test:e2e
set -euo pipefail
cd "$(dirname "$0")/.."
source tests/lib_stack.sh
GWPORT=${GW_PORT:-54332}; APPPORT=${APP_PORT:-3100}
node tests/e2e/gateway.cjs "$GWPORT" "http://127.0.0.1:$APIPORT" "$SECRET" & PIDS="$PIDS $!"
NEXT_PUBLIC_SUPABASE_URL="http://127.0.0.1:$GWPORT" NEXT_PUBLIC_SUPABASE_ANON_KEY=local-anon-key \
  npx next dev -p "$APPPORT" > "$DIR/next.log" 2>&1 & PIDS="$PIDS $!"
for _ in $(seq 1 90); do curl -fs "http://127.0.0.1:$APPPORT/about" >/dev/null 2>&1 && break; sleep 1; done
curl -fs "http://127.0.0.1:$APPPORT/about" >/dev/null || { tail -30 "$DIR/next.log"; exit 1; }
APP_URL="http://127.0.0.1:$APPPORT" SHOTS_DIR="${SHOTS_DIR:-}" node tests/e2e/smoke.cjs || { tail -20 "$DIR/next.log"; exit 1; }
