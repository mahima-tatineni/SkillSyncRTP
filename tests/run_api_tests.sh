#!/usr/bin/env bash
# Boots PostgreSQL + PostgREST locally, loads migration + seed, runs the vitest suites.
# Needs PostgreSQL 14+ server binaries and a `postgrest` binary (POSTGREST_BIN or on PATH). Usage: npm run test:api
set -euo pipefail
cd "$(dirname "$0")/.."
source tests/lib_stack.sh
PGRST_URL="http://127.0.0.1:$APIPORT" PGRST_JWT_SECRET=$SECRET npx vitest run
