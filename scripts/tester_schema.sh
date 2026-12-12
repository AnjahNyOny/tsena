#!/usr/bin/env bash
# Teste les migrations Supabase sur un Postgres local jetable (sans Docker).
#
# 1. crée un cluster Postgres temporaire ;
# 2. applique une imitation minimale de Supabase (rôles, auth.uid()) ;
# 3. applique toutes les migrations de supabase/migrations/ dans l'ordre ;
# 4. lance les tests de scripts/schema/tests_*.sql ;
# 5. supprime le cluster.
#
# Prérequis : Postgres installé (brew install postgresql@17).
# Usage : scripts/tester_schema.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TMP="$(mktemp -d "${TMPDIR:-/tmp}/tsena-schema.XXXXXX")"
PORT="${PGTEST_PORT:-54329}"
export PGHOST="$TMP" PGPORT="$PORT" PGUSER=postgres PGDATABASE=postgres

cleanup() {
  pg_ctl -D "$TMP/data" -m immediate stop >/dev/null 2>&1 || true
  rm -rf "$TMP"
}
trap cleanup EXIT

initdb -D "$TMP/data" -U postgres --auth=trust --no-instructions >/dev/null
pg_ctl -D "$TMP/data" -o "-k $TMP -p $PORT -c listen_addresses='' -c wal_level=logical" -l "$TMP/log" -w start >/dev/null

run() { psql -X -q -v ON_ERROR_STOP=1 -f "$1"; }

echo "→ imitation de Supabase"
run "$ROOT/scripts/schema/stub_supabase.sql"

for migration in "$ROOT"/supabase/migrations/*.sql; do
  echo "→ migration $(basename "$migration")"
  run "$migration"
done

for test in "$ROOT"/scripts/schema/tests_*.sql; do
  echo "→ tests $(basename "$test")"
  psql -X -q -v ON_ERROR_STOP=1 -f "$test" 2>&1 | sed -e 's/^psql:[^:]*:[0-9]*: //' -e 's/^NOTICE:  /  /' -e '/^$/d'
done
