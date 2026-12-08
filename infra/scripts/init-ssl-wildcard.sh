#!/usr/bin/env bash
# ARCH-22 — Wildcard Let's Encrypt issuance for MER via DNS-01.
#
#   ./infra/scripts/init-ssl-wildcard.sh [--staging] [--force]
#
# Issues ONE certificate lineage named $DOMAIN covering:
#   $DOMAIN   (apex)   and   *.$DOMAIN   (admin, api, docs, future)
# so every vhost in infra/nginx/templates/mer.conf.template serves
# the same two files. After issuance, renewals are handled by
# infra/scripts/renew-ssl.sh --wildcard (same plugin), and
# --check-all verifies every host after each renewal.
#
# The DNS-01 challenge needs API access to the DNS zone — the ONE
# step that cannot live in this repo. Pick the plugin matching your
# DNS provider in .env (CERTBOT_DNS_PLUGIN):
#
#   cloudflare | digitalocean | ovh | linode | rfc2136 | google
#       -> credentials file required: copy
#          infra/certbot/credentials.example.ini to
#          infra/certbot/<CERTBOT_DNS_CREDENTIALS> (default
#          dns-credentials.ini), fill in the provider token, chmod 600.
#          The file is git-ignored and mounted read-only.
#   route53
#       -> no file: export AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
#          for an IAM user allowed to edit the hosted zone.
#   manual
#       -> works with ANY registrar: certbot prints the TXT values
#          and waits; you add them at the registrar and press Enter.
#          Renewal is manual too — prefer a plugin for production.
#
# Provider API tokens are powerful: create a token scoped to ONLY
# the mercms.shop zone (DNS edit), nothing else, and rotate it if it
# ever leaves the server.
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
PLUGIN="${CERTBOT_DNS_PLUGIN:-manual}"
CREDENTIALS_NAME="${CERTBOT_DNS_CREDENTIALS:-dns-credentials.ini}"
CREDENTIALS_FILE="infra/certbot/$CREDENTIALS_NAME"
CERT_DIR="/etc/letsencrypt/live/$DOMAIN"

case "$PLUGIN" in
  cloudflare|digitalocean|ovh|linode|rfc2136|google)
    IMAGE="certbot/dns-$PLUGIN:v3.1.0"
    AUTH_ARGS=(--dns-$PLUGIN --dns-$PLUGIN-credentials "/etc/certbot-dns/$CREDENTIALS_NAME" --dns-$PLUGIN-propagation-seconds 60)
    if [[ ! -f "$CREDENTIALS_FILE" ]]; then
      echo "ERROR: $CREDENTIALS_FILE not found." >&2
      echo "       Copy infra/certbot/credentials.example.ini to that path, fill in the $PLUGIN token, chmod 600 it." >&2
      exit 1
    fi
    if [[ "$(stat -c %a "$CREDENTIALS_FILE")" != "600" ]]; then
      echo "WARNING: $CREDENTIALS_FILE should be chmod 600 (it holds a DNS API token)." >&2
      [[ "$FORCE" == 1 ]] || { echo "Re-run with --force to continue anyway." >&2; exit 1; }
    fi
    ;;
  route53)
    IMAGE="certbot/dns-route53:v3.1.0"
    AUTH_ARGS=(--dns-route53)
    : "${AWS_ACCESS_KEY_ID:?AWS_ACCESS_KEY_ID must be exported for the route53 plugin}"
    : "${AWS_SECRET_ACCESS_KEY:?AWS_SECRET_ACCESS_KEY must be exported for the route53 plugin}"
    ;;
  manual)
    IMAGE="certbot/certbot:v3.1.0"
    AUTH_ARGS=(--manual --preferred-challenges dns)
    echo ">> MANUAL DNS-01: certbot will show TXT records for _acme-challenge.$DOMAIN."
    echo "   Add BOTH values at your registrar, wait for propagation, then press Enter."
    echo "   (Apex and wildcard share the same _acme-challenge name — two TXT values.)"
    ;;
  *)
    echo "ERROR: unsupported CERTBOT_DNS_PLUGIN '$PLUGIN'." >&2
    echo "       Supported: cloudflare, digitalocean, ovh, linode, rfc2136, google, route53, manual." >&2
    exit 2
    ;;
esac

# --- 1. DNS preflight: every host of the architecture must resolve here.
echo ">> Checking DNS for the five hosts of $DOMAIN"
PUBLIC_IP="$(curl -fsS --max-time 10 https://api.ipify.org || true)"
for host in "$DOMAIN" "www.$DOMAIN" "admin.$DOMAIN" "api.$DOMAIN" "docs.$DOMAIN"; do
  RESOLVED="$(getent hosts "$host" | awk '{print $1}' | head -n1 || true)"
  if [[ -z "$RESOLVED" ]]; then
    echo "ERROR: $host does not resolve. Create the DNS A/AAAA records first (docs/dns-inventory.md)." >&2
    [[ "$FORCE" == 1 ]] || exit 1
  elif [[ -n "$PUBLIC_IP" && "$RESOLVED" != "$PUBLIC_IP" ]]; then
    echo "WARNING: $host resolves to $RESOLVED but this host's public IP is $PUBLIC_IP." >&2
    [[ "$FORCE" == 1 ]] || { echo "Re-run with --force to continue anyway." >&2; exit 1; }
  else
    echo "   $host -> $RESOLVED (ok)"
  fi
done

# --- 2. Locate the letsencrypt volume the compose stack owns.
# The volume KEY is mer-letsencrypt; its full name is
# mer-cms_mer-letsencrypt under the pinned project name. Primary
# lookup filters by BOTH compose labels so an orphaned pre-rename
# volume (project `mer`, full name mer_mer-letsencrypt) can never be
# picked by mistake. Fallback: a volume created manually with
# `docker volume create` (e.g. during a data migration) carries NO
# labels and Compose merely adopts it, so if the label lookup comes
# up empty, adopt the volume by its exact deterministic name — a
# different name from the pre-rename one, so the safety intent holds.
LE_VOLUME="$(docker volume ls -q --filter label=com.docker.compose.project=mer-cms --filter label=com.docker.compose.volume=mer-letsencrypt | head -n1 || true)"
if [[ -z "$LE_VOLUME" ]] && docker volume inspect mer-cms_mer-letsencrypt >/dev/null 2>&1; then
  LE_VOLUME="mer-cms_mer-letsencrypt"
  echo ">> Note: letsencrypt volume has no compose labels (manually created) — adopting it by exact name: $LE_VOLUME"
fi
if [[ -z "$LE_VOLUME" ]]; then
  echo "ERROR: compose volume mer-letsencrypt (project mer-cms) not found. Start the certbot service once (e.g. 'docker compose -f compose.yaml -f compose.prod.yaml up -d certbot') so compose creates the volume — only certbot/nginx mount it; 'up -d db' does NOT create it." >&2
  exit 1
fi
echo ">> Using letsencrypt volume: $LE_VOLUME"

# --- 3. Dummy cert so nginx can start before the real one exists.
# Written ONLY when no certificate files are present at all: re-running
# this script on a server that already holds a REAL lineage must never
# clobber it with a fresh 1-day dummy.
if "${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
  test -f '$CERT_DIR/fullchain.pem' && test -f '$CERT_DIR/privkey.pem'"; then
  echo ">> Certificate files already present for $DOMAIN — leaving them untouched (no dummy written)"
else
  echo ">> Creating dummy certificate for $DOMAIN (bootstrap only)"
  "${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
    mkdir -p '$CERT_DIR' &&
    openssl req -x509 -nodes -newkey rsa:2048 -days 1 \
      -keyout '$CERT_DIR/privkey.pem' \
      -out '$CERT_DIR/fullchain.pem' \
      -subj '/CN=$DOMAIN'"
fi

echo ">> Starting nginx with the current certificate"
"${COMPOSE[@]}" up -d nginx

# --- 4. Issue the wildcard certificate via DNS-01.
# The step-3 dummy is PLAIN files in live/$DOMAIN — no archive/ symlinks
# and no renewal/$DOMAIN.conf — so it is not a lineage certbot can save
# over: once the challenges validate, issuance aborts with "live
# directory exists for $DOMAIN". Detect exactly that shape (live dir
# present, renewal config absent) and clear it before issuing. The
# running nginx keeps serving the dummy from memory until the step-5
# reload, so removing the files now is safe. A REAL lineage always has
# a renewal config — when one is present, delete nothing.
if "${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
  test -d '$CERT_DIR' && test ! -f '/etc/letsencrypt/renewal/$DOMAIN.conf'"; then
  echo ">> Clearing bootstrap dummy lineage for $DOMAIN so certbot can save the real certificate"
  "${COMPOSE[@]}" run --rm --entrypoint sh certbot -c "
    rm -rf '$CERT_DIR' '/etc/letsencrypt/archive/$DOMAIN' &&
    rm -f '/etc/letsencrypt/renewal/$DOMAIN.conf'"
fi

echo ">> Requesting wildcard certificate (plugin=$PLUGIN staging=$STAGING)"
DOCKER_ARGS=(run --rm -v "$LE_VOLUME:/etc/letsencrypt" -v "$PWD/infra/certbot:/etc/certbot-dns:ro")
if [[ "$PLUGIN" == "manual" ]]; then
  DOCKER_ARGS+=(-it)
fi
if [[ "$PLUGIN" == "route53" ]]; then
  DOCKER_ARGS+=(-e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY)
fi
CERTBOT_ARGS=(
  certonly "${AUTH_ARGS[@]}"
  -d "$DOMAIN" -d "*.$DOMAIN"
  --email "$SSL_EMAIL" --agree-tos --no-eff-email --force-renewal
  --cert-name "$DOMAIN"
)
[[ "$STAGING" == 1 ]] && CERTBOT_ARGS+=(--staging)
docker "${DOCKER_ARGS[@]}" "$IMAGE" "${CERTBOT_ARGS[@]}"

# --- 5. Reload nginx and verify every host.
echo ">> Reloading nginx"
"${COMPOSE[@]}" exec -T nginx nginx -s reload || "${COMPOSE[@]}" restart nginx

echo ">> Verifying all hosts"
./infra/scripts/renew-ssl.sh --check-all
echo ">> Done. The wildcard lineage renews with: ./infra/scripts/renew-ssl.sh --wildcard"
