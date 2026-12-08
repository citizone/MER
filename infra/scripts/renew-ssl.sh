#!/usr/bin/env bash
# ARCH-15 — Manual renewal + certificate expiry check for MER.
#
#   ./infra/scripts/renew-ssl.sh              renew the webroot lineage now (if due), reload nginx, then check expiry
#   ./infra/scripts/renew-ssl.sh --check      only check the apex certificate's expiry
#   ./infra/scripts/renew-ssl.sh --check-all  check EVERY host of the domain architecture
#                                             (apex, www, admin, api, docs): cert readable, days left,
#                                             and the presented certificate actually covers that host (ARCH-22)
#   ./infra/scripts/renew-ssl.sh --wildcard   renew the wildcard lineage via its DNS plugin (ARCH-22),
#                                             reload nginx, then run the equivalent of --check-all
#
# Exit codes: 0 = healthy (> 30 days left), 3 = expires within 30 days,
#             4 = certificate could not be read at all,
#             5 = a host is NOT covered by the presented certificate.
# The non-zero codes are deliberate so monitoring/cron can alert on them.
#
# Day-to-day renewal is automatic: the certbot service in compose.prod.yaml
# runs `certbot renew` every 12h and signals nginx to reload. To run the
# same check from the host scheduler instead, either:
#   cron:    17 4 * * * cd /opt/mer && ./infra/scripts/renew-ssl.sh --check || mail -s "MER cert expiring" ops@example.com
#   systemd: a oneshot service running this script + a daily .timer
#            (examples in docs/runbooks/deployment-docker-ssl.md).
set -euo pipefail
cd "$(dirname "$0")/../.."

COMPOSE=(docker compose -f compose.yaml -f compose.prod.yaml)
MODE="renew"
case "${1:-}" in
  "")         MODE="renew" ;;
  --check)    MODE="check" ;;
  --check-all) MODE="check-all" ;;
  --wildcard) MODE="wildcard" ;;
  *) echo "unknown argument: ${1:-}" >&2; exit 2 ;;
esac

if [[ -f .env ]]; then set -a; source .env; set +a; fi
: "${DOMAIN:?DOMAIN must be set (in .env or the environment)}"
WARN_DAYS=30

check_expiry() {
  local enddate epoch now days
  enddate="$(echo | openssl s_client -connect "$DOMAIN:443" -servername "$DOMAIN" 2>/dev/null \
    | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)" || true
  if [[ -z "${enddate:-}" ]]; then
    echo "ERROR: could not read the live certificate for $DOMAIN" >&2
    return 4
  fi
  epoch="$(date -d "$enddate" +%s)"
  now="$(date +%s)"
  days=$(( (epoch - now) / 86400 ))
  echo "Certificate for $DOMAIN expires in $days day(s) ($enddate)."
  if [[ "$days" -lt "$WARN_DAYS" ]]; then
    echo "WARNING: certificate expires within $WARN_DAYS days — renew now." >&2
    return 3
  fi
  return 0
}

check_host() {
  # $1 = host. Verifies the live certificate for $1: readable, covers
  # $1 by SAN (exact or wildcard), and not inside the warning window.
  local host="$1" cert enddate epoch now days sans
  cert="$(echo | openssl s_client -connect "$host:443" -servername "$host" 2>/dev/null \
    | openssl x509 -noout -enddate -ext subjectAltName 2>/dev/null)" || true
  if [[ -z "${cert:-}" ]]; then
    echo "ERROR: could not read the live certificate for $host" >&2
    return 4
  fi
  enddate="$(printf '%s\n' "$cert" | sed -n 's/^notAfter=//p')"
  sans="$(printf '%s\n' "$cert" | grep -o 'DNS:[^,]*' | sed 's/DNS://' || true)"
  epoch="$(date -d "$enddate" +%s)"; now="$(date +%s)"
  days=$(( (epoch - now) / 86400 ))
  local covered=0 s
  while IFS= read -r s; do
    [[ -z "$s" ]] && continue
    if [[ "$s" == "$host" ]]; then covered=1; fi
    if [[ "$s" == \*.* && "$host" == *."${s#\*.}" && "$host" != "${s#\*.}" ]]; then covered=1; fi
  done <<< "$sans"
  if [[ "$covered" == 0 ]]; then
    echo "ERROR: certificate for $host does NOT cover this host (SANs: $(printf '%s' "$sans" | paste -sd, -))" >&2
    return 5
  fi
  echo "Certificate for $host expires in $days day(s) ($enddate), SAN coverage ok."
  if [[ "$days" -lt "$WARN_DAYS" ]]; then
    echo "WARNING: certificate for $host expires within $WARN_DAYS days — renew now." >&2
    return 3
  fi
  return 0
}

renew_wildcard() {
  # ARCH-22: the wildcard lineage was issued with a DNS plugin the
  # stock certbot image does not ship, so renewal runs the matching
  # plugin image against the same letsencrypt volume. The renewal
  # config stored at issuance names the plugin + credentials path;
  # the credentials directory is mounted at the same place.
  local plugin="${CERTBOT_DNS_PLUGIN:-manual}"
  if [[ "$plugin" == "manual" ]]; then
    echo "ERROR: CERTBOT_DNS_PLUGIN=manual — a manual DNS-01 lineage cannot renew unattended." >&2
    echo "       Re-run infra/scripts/init-ssl-wildcard.sh (it re-issues), or switch to a plugin." >&2
    return 2
  fi
  local image="certbot/dns-$plugin:v3.1.0"
  [[ "$plugin" == "route53" ]] && image="certbot/dns-route53:v3.1.0"
  local le_volume
  # Primary lookup filters by the project label as well as the
  # volume key, so an orphaned pre-rename volume (project `mer`,
  # full name mer_mer-letsencrypt) is never picked. Fallback: a
  # volume created manually with `docker volume create` carries NO
  # labels and Compose merely adopts it, so if the label lookup
  # comes up empty, adopt the volume by its exact deterministic
  # name — still a different name from the pre-rename one.
  le_volume="$(docker volume ls -q --filter label=com.docker.compose.project=mer-cms --filter label=com.docker.compose.volume=mer-letsencrypt | head -n1 || true)"
  if [[ -z "$le_volume" ]] && docker volume inspect mer-cms_mer-letsencrypt >/dev/null 2>&1; then
    le_volume="mer-cms_mer-letsencrypt"
    echo ">> Note: letsencrypt volume has no compose labels (manually created) — adopting it by exact name: $le_volume"
  fi
  if [[ -z "$le_volume" ]]; then
    echo "ERROR: compose volume mer-letsencrypt (project mer-cms) not found. Start the certbot service once ('docker compose -f compose.yaml -f compose.prod.yaml up -d certbot') so compose creates it — only certbot/nginx mount that volume." >&2
    return 2
  fi
  echo ">> Renewing wildcard lineage with $image"
  local args=(run --rm -v "$le_volume:/etc/letsencrypt" -v "$PWD/infra/certbot:/etc/certbot-dns:ro")
  if [[ "$plugin" == "route53" ]]; then
    args+=(-e AWS_ACCESS_KEY_ID -e AWS_SECRET_ACCESS_KEY)
  fi
  docker "${args[@]}" "$image" renew
  "${COMPOSE[@]}" exec -T nginx nginx -s reload || true
}

case "$MODE" in
  check)
    check_expiry
    ;;
  check-all)
    rc=0
    for host in "$DOMAIN" "www.$DOMAIN" "admin.$DOMAIN" "api.$DOMAIN" "docs.$DOMAIN"; do
      check_host "$host" || rc=$?
    done
    exit "$rc"
    ;;
  wildcard)
    renew_wildcard
    rc=0
    for host in "$DOMAIN" "www.$DOMAIN" "admin.$DOMAIN" "api.$DOMAIN" "docs.$DOMAIN"; do
      check_host "$host" || rc=$?
    done
    exit "$rc"
    ;;
  renew)
    echo ">> Running certbot renew"
    "${COMPOSE[@]}" run --rm --entrypoint certbot certbot renew \
      --webroot -w /var/www/certbot \
      --deploy-hook 'touch /var/run/nginx-signal/.reload-nginx'
    # The signal volume only reaches the long-running certbot service's
    # mounts in this one-shot container too, but nginx watches the same
    # shared volume, so the flag works for both paths. Reload explicitly as
    # a belt-and-braces measure:
    "${COMPOSE[@]}" exec -T nginx nginx -s reload || true
    check_expiry
    ;;
esac
