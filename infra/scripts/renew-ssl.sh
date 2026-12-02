#!/usr/bin/env bash
# ARCH-15 — Manual renewal + certificate expiry check for MER.
#
#   ./infra/scripts/renew-ssl.sh           renew now (if due), reload nginx, then check expiry
#   ./infra/scripts/renew-ssl.sh --check   only check the live certificate's expiry
#
# Exit codes: 0 = healthy (> 30 days left), 3 = expires within 30 days,
#             4 = certificate could not be read at all.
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
CHECK_ONLY=0
[[ "${1:-}" == "--check" ]] && CHECK_ONLY=1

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

if [[ "$CHECK_ONLY" == 0 ]]; then
  echo ">> Running certbot renew"
  "${COMPOSE[@]}" run --rm --entrypoint certbot certbot renew \
    --webroot -w /var/www/certbot \
    --deploy-hook 'touch /var/run/nginx-signal/.reload-nginx'
  # The signal volume only reaches the long-running certbot service's
  # mounts in this one-shot container too, but nginx watches the same
  # shared volume, so the flag works for both paths. Reload explicitly as
  # a belt-and-braces measure:
  "${COMPOSE[@]}" exec -T nginx nginx -s reload || true
fi

check_expiry
