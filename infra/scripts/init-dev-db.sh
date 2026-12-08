#!/usr/bin/env bash
# init-dev-db.sh — bootstrap the ISOLATED dev database (ARCH-28).
#
# Run ON THE SERVER, from the repo checkout, after the stack is up
# WITH the remote-access overlay:
#   docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml up -d db
#   bash infra/scripts/init-dev-db.sh
#
# What it does (idempotent — safe to re-run; re-running also rotates
# the dev password to whatever .env currently holds):
#   * Creates the role mer_dev (LOGIN, no superuser/createdb/
#     createrole, connection limit 10) with the password from
#     MER_DEV_DB_PASSWORD in the server .env — and refuses to run if
#     that variable is unset or equals POSTGRES_PASSWORD.
#   * Creates the database mer_dev owned by mer_dev.
#   * Revokes EVERYTHING mer_dev could reach on the production
#     database, and removes PUBLIC's default CONNECT on it (the
#     production role keeps an explicit grant). The laptop therefore
#     can never read production data with the dev credentials; the
#     pg_hba half of the isolation lives in infra/postgres/pg_hba.conf.
#   * Warns if the running server does NOT have the overlay's
#     pg_hba loaded (db started without compose.db-access.yaml).
#
# It never prints the password. The connection string it prints at
# the end has the password redacted — William copies the real value
# from the server .env into the laptop's .env.local himself.
set -euo pipefail

cd "$(dirname "$0")/../.."

ENV_FILE="${ENV_FILE:-.env}"
if [ ! -f "$ENV_FILE" ]; then
	echo "ERROR: $ENV_FILE not found. Run this on the server checkout with the production .env in place." >&2
	exit 1
fi

get_env() {
	grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- | tr -d '\r' | sed -e 's/^"//' -e 's/"$//'
}

POSTGRES_USER="$(get_env POSTGRES_USER)"
POSTGRES_USER="${POSTGRES_USER:-mer}"
POSTGRES_DB="$(get_env POSTGRES_DB)"
POSTGRES_DB="${POSTGRES_DB:-mer}"
POSTGRES_PASSWORD="$(get_env POSTGRES_PASSWORD)"
DEV_PASSWORD="$(get_env MER_DEV_DB_PASSWORD)"
MER_DB_PORT="$(get_env MER_DB_PORT)"
MER_DB_PORT="${MER_DB_PORT:-15432}"
DOMAIN="$(get_env DOMAIN)"
DOMAIN="${DOMAIN:-mercms.shop}"

if [ -z "$DEV_PASSWORD" ]; then
	echo "ERROR: MER_DEV_DB_PASSWORD is not set in $ENV_FILE." >&2
	echo "Generate one on the server (openssl rand -base64 24), put it in $ENV_FILE as MER_DEV_DB_PASSWORD, and re-run." >&2
	exit 1
fi
if [ -n "$POSTGRES_PASSWORD" ] && [ "$DEV_PASSWORD" = "$POSTGRES_PASSWORD" ]; then
	echo "ERROR: MER_DEV_DB_PASSWORD must DIFFER from POSTGRES_PASSWORD — the dev credentials must never unlock production." >&2
	exit 1
fi

COMPOSE=(docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml)

if ! "${COMPOSE[@]}" exec -T db pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB" >/dev/null 2>&1; then
	echo "ERROR: the db container is not reachable. Start the stack WITH the overlay first:" >&2
	echo "  docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml up -d db" >&2
	exit 1
fi

"${COMPOSE[@]}" exec -T db psql -v ON_ERROR_STOP=1 \
	-v devpw="$DEV_PASSWORD" -v prod_db="$POSTGRES_DB" -v prod_user="$POSTGRES_USER" \
	-U "$POSTGRES_USER" -d "$POSTGRES_DB" <<'SQL'
-- Role: create on first run; afterwards re-assert the (lack of)
-- privileges and rotate the password to the current .env value.
DO $do$
BEGIN
	IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'mer_dev') THEN
		ALTER ROLE mer_dev WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 10 PASSWORD :'devpw';
	ELSE
		CREATE ROLE mer_dev WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION CONNECTION LIMIT 10 PASSWORD :'devpw';
	END IF;
END
$do$;

-- Database: CREATE DATABASE cannot run inside a DO block, so emit
-- it as text and let \gexec execute it only when missing.
SELECT 'CREATE DATABASE mer_dev OWNER mer_dev'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'mer_dev')
\gexec

ALTER DATABASE mer_dev OWNER TO mer_dev;
GRANT ALL PRIVILEGES ON DATABASE mer_dev TO mer_dev;

-- Isolation: the dev role gets NOTHING on the production database,
-- and PUBLIC's implicit CONNECT goes away so the explicit grant to
-- the production role below is the only door in.
REVOKE ALL PRIVILEGES ON DATABASE :"prod_db" FROM mer_dev;
REVOKE CONNECT ON DATABASE :"prod_db" FROM PUBLIC;
GRANT CONNECT ON DATABASE :"prod_db" TO :"prod_user";
REVOKE CONNECT ON DATABASE postgres FROM PUBLIC;
GRANT CONNECT ON DATABASE postgres TO :"prod_user";
SQL

# The pg_hba half of the isolation only exists if the running server
# loaded infra/postgres/pg_hba.conf, i.e. db was (re)started with
# compose.db-access.yaml. Check the live rules and warn loudly.
HBA_DEV_RULES="$("${COMPOSE[@]}" exec -T db psql -tA -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "SELECT count(*) FROM pg_hba_file_rules WHERE user_name @> ARRAY['mer_dev']" 2>/dev/null || echo 0)"
if [ "$HBA_DEV_RULES" = "0" ]; then
	echo "WARNING: the running PostgreSQL has NO mer_dev pg_hba rules — the db container was started WITHOUT compose.db-access.yaml." >&2
	echo "Privileges are set, but the TLS-only / dev-pinned pg_hba isolation is NOT active. Recreate db with the overlay:" >&2
	echo "  docker compose -f compose.yaml -f compose.prod.yaml -f compose.db-access.yaml up -d --force-recreate db" >&2
fi

echo "Dev database ready."
echo "Laptop connection string (password redacted — copy the real MER_DEV_DB_PASSWORD from the server .env):"
echo "  postgresql://mer_dev:****@db.${DOMAIN}:${MER_DB_PORT}/mer_dev?sslmode=require"
