#!/usr/bin/env bash
# ARCH-14 — First-time Let's Encrypt issuance for MER.
#
#   ./infra/scripts/init-ssl.sh [--staging] [--force]
#
# Flow (the well-known dummy-certificate bootstrap):
#   1. Validate DOMAIN / SSL_EMAIL from .env and check DNS resolves here.
#   2. Create a temporary self-signed cert so nginx can start at all
#      (its 443 server block points at files that must exist).
#   3. Start nginx, delete the dummy, request the real cert via webroot.
#   4. Reload nginx. After this, the certbot service renews automatically
#      (ARCH-15); infra/scripts/renew-ssl.sh covers manual renewal/checks.
set -euo pipefail
cd "$(dirname "$0")/../.."

COMPOSE=(docker compose -f compose.yaml -f compose.prod.yaml)
STAGING=0
FORCE=0
for arg in "$@"; do
  case "$arg" in
    --staging) STAGING=1 ;;
    --force)   FORCE=1 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

if [[ ! -f .env ]]; then
  echo "ERROR: .env not found. Copy .env.production.example to .env and fill it in first." >&2
  exit 1
fi
set -a; # shellcheck disable=SC1091
source .env; set +a

: "${DOMAIN:?DOMAIN must be set in .env}"
: "${SSL_EMAIL:?SSL_EMAIL must be set in .env}"
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"

# --- 1. DNS preflight -------------------------------------------------------
echo ">> Checking DNS for $DOMAIN and www.$DOMAIN"
PUBLIC_IP="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
for host in "$DOMAIN" "www.$DOMAIN"; do
  RESOLVED="$(getent hosts "$host" | awk '{print $1}' | head -n1 || true)"
  if [[ -z "$RESOLVED" ]]; then
    echo "ERROR: $host does not resolve. Create the DNS A/AAAA records first." >&2
    [[ "$FORCE" == 1 ]] || exit 1
  elif [[ -n "$PUBLIC_IP" && "$RESOLVED" != "$PUBLIC_IP" ]]; then
    echo "WARNING: $host resolves to $RESOLVED but this host's public IP is $PUBLIC_IP." >&2
    echo "         Let's Encrypt validates against DNS — issuance will likely fail." >&2
    [[ "$FORCE" == 1 ]] || { echo "Re-run with --force to continue anyway." >&2; exit 1; }
  else
    echo "   $host -> $RESOLVED (ok)"
  fi
done

# --- 2. Dummy self-signed certificate --------------------------------------
echo ">> Creating dummy certificate for $DOMAIN"
"${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
  mkdir -p '$CERT_DIR' &&
  openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
    -keyout '$CERT_DIR/privkey.pem' \
    -out '$CERT_DIR/fullchain.pem' \
    -subj '/CN=$DOMAIN'"

# --- 3. Start nginx on the dummy cert, then swap in the real one -----------
echo ">> Starting nginx with the dummy certificate"
"${COMPOSE[@]}" up -d nginx

echo ">> Deleting dummy certificate"
"${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
  rm -rf '$CERT_DIR' /etc/letsencrypt/archive/$DOMAIN /etc/letsencrypt/renewal/$DOMAIN.conf"

echo ">> Requesting real certificate from Let's Encrypt (staging=$STAGING)"
CERTBOT_ARGS=(
  certonly --webroot -w /var/www/certbot
  -d "$DOMAIN" -d "www.$DOMAIN"
  --email "$SSL_EMAIL" --agree-tos --no-eff-email --force-renewal
)
[[ "$STAGING" == 1 ]] && CERTBOT_ARGS+=(--staging)
"${COMPOSE[@]}" run --rm --entrypoint certbot certbot "${CERTBOT_ARGS[@]}"

# --- 4. Reload nginx with the real certificate ------------------------------
echo ">> Reloading nginx"
"${COMPOSE[@]}" exec -T nginx nginx -s reload || "${COMPOSE[@]}" restart nginx

echo ">> Done. Verify with: ./infra/scripts/renew-ssl.sh --check"
