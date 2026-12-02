#!/usr/bin/env bash
# Static infrastructure checks (ARCH-11..ARCH-17). Safe to run anywhere:
# without Docker it prints "skipped" and exits 0. With Docker it validates
# both compose overlays and, when openssl is available on the host, the
# nginx configuration (rendered with a throwaway dummy certificate).
# It does not start the stack and does not replace tests/e2e/smoke.sh.
set -uo pipefail
cd "$(dirname "$0")/../.."

if ! command -v docker >/dev/null 2>&1; then
  echo "infra-smoke: skipped (docker not available)"
  exit 0
fi

# Dummy values so production's mandatory `:?` interpolations resolve.
export POSTGRES_PASSWORD=infra-smoke
export PGADMIN_DEFAULT_PASSWORD=infra-smoke
export DOMAIN=example.com
export SSL_EMAIL=smoke@example.com

fail=0
echo ">> docker compose config (dev overlay)"
docker compose -f compose.yaml -f compose.dev.yaml config -q || fail=1
echo ">> docker compose config (prod overlay)"
docker compose -f compose.yaml -f compose.prod.yaml config -q || fail=1

if command -v openssl >/dev/null 2>&1; then
  echo ">> nginx -t (dummy certificate)"
  tmp="$(mktemp -d)"
  trap 'rm -rf "$tmp"' EXIT
  mkdir -p "$tmp/letsencrypt/live/$DOMAIN" "$tmp/certbot-www"
  openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
    -keyout "$tmp/letsencrypt/live/$DOMAIN/privkey.pem" \
    -out "$tmp/letsencrypt/live/$DOMAIN/fullchain.pem" \
    -subj "/CN=$DOMAIN" >/dev/null 2>&1
  docker run --rm \
    -e DOMAIN="$DOMAIN" \
    -v "$PWD/infra/nginx/nginx.conf:/etc/nginx/nginx.conf:ro" \
    -v "$PWD/infra/nginx/templates:/etc/nginx/templates:ro" \
    -v "$tmp/letsencrypt:/etc/letsencrypt:ro" \
    -v "$tmp/certbot-www:/var/www/certbot:ro" \
    nginx:1.27-alpine nginx -t || fail=1
else
  echo "infra-smoke: nginx -t skipped (openssl not available on host)"
fi

if [[ "$fail" != 0 ]]; then
  echo "infra-smoke: FAILED"
  exit 1
fi
echo "infra-smoke: ok"
