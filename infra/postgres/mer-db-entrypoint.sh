#!/bin/sh
# mer-db-entrypoint.sh — TLS preparation wrapper for the db service
# under compose.db-access.yaml (ARCH-28). Mounted over the postgres
# image's entrypoint by that overlay only.
#
# Why: PostgreSQL with ssl=on needs the certificate + key readable
# by the postgres user, with the key at mode 600. The certbot files
# in the mer-letsencrypt volume are root-owned (key already 600 for
# root) and addressed through symlinks — postgres would refuse them.
# This wrapper runs as root (exactly like the stock entrypoint),
# copies the two files into a container-local directory with the
# right owner/modes, then hands over to the real entrypoint.
#
# The copies live in /var/run/postgresql-certs (container writable
# layer only — never a volume, never the repo) and are refreshed on
# every container start, so a renewed certificate is picked up by
# recreating the db container.
set -e

DOMAIN="${DOMAIN:-mercms.shop}"
SRC="/etc/letsencrypt/live/${DOMAIN}"
DST="/var/run/postgresql-certs"

if [ ! -f "${SRC}/fullchain.pem" ] || [ ! -f "${SRC}/privkey.pem" ]; then
	echo "mer-db-entrypoint: wildcard certificate not found at ${SRC}." >&2
	echo "Run infra/scripts/init-ssl-wildcard.sh first (ARCH-22), then recreate the db container." >&2
	exit 1
fi

mkdir -p "${DST}"
# -L: follow the certbot symlinks into archive/ inside the volume.
cp -L "${SRC}/fullchain.pem" "${DST}/fullchain.pem"
cp -L "${SRC}/privkey.pem" "${DST}/privkey.pem"
chown postgres:postgres "${DST}" "${DST}/fullchain.pem" "${DST}/privkey.pem"
chmod 700 "${DST}"
chmod 644 "${DST}/fullchain.pem"
chmod 600 "${DST}/privkey.pem"

exec docker-entrypoint.sh "$@"
