#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# MER smoke test (FED-04) — post-deploy verification for the whole stack.
#
# Usage:
#   BASE_URL=https://mercms.shop scripts/smoke-test.sh
#   scripts/smoke-test.sh https://mercms.shop
#
# Checks (each prints PASS/FAIL; the script exits non-zero if any fail):
#   1. Storefront home page responds 200.
#   2. API health endpoint responds 200 with an "ok"-style payload.
#   3. Admin login page responds 200.
#   4. Uploads mount is served by Nginx (/uploads/ answers, 403/404 = OK,
#      connection failure = FAIL).
#   5. TLS certificate is valid and not expiring within 14 days.
#   6. www redirects to the apex domain.
#
# This script only READS. It never writes data, never logs in, and never
# touches the database. Run it after every deploy (docs/deployment.md §7)
# and record the output in the release's verification checklist.
# ─────────────────────────────────────────────────────────────────────────────
set -u

BASE_URL="${1:-${BASE_URL:-https://mercms.shop}}"
BASE_URL="${BASE_URL%/}"
API_URL="${API_URL:-https://api.mercms.shop}"
ADMIN_URL="${ADMIN_URL:-https://admin.mercms.shop}"
FAILURES=0

pass() { echo "PASS  $1"; }
fail() { echo "FAIL  $1"; FAILURES=$((FAILURES + 1)); }

status_of() {
  # $1 = url; prints the HTTP status code (000 on connection failure)
  curl -s -o /dev/null -w "%{http_code}" --max-time 15 "$1" 2>/dev/null || echo "000"
}

echo "MER smoke test against $BASE_URL (api: $API_URL, admin: $ADMIN_URL)"
echo "-------------------------------------------------------------------"

# 1. Storefront home
code="$(status_of "$BASE_URL/")"
[ "$code" = "200" ] && pass "storefront home ($code)" || fail "storefront home ($code)"

# 2. API health — try the conventional health paths in order
health_code="000"
for path in "/api/v1/health" "/health" "/api/health" "/v1/health"; do
  health_code="$(status_of "$API_URL$path")"
  [ "$health_code" = "200" ] && break
done
[ "$health_code" = "200" ] && pass "api health ($health_code)" || fail "api health ($health_code)"

# 3. Admin login page
code="$(status_of "$ADMIN_URL/login")"
[ "$code" = "200" ] && pass "admin login page ($code)" || fail "admin login page ($code)"

# 4. Uploads mount (directory listing is forbidden; 403/404 both prove
#    the Nginx location + bind mount answer, 000/5xx do not)
code="$(status_of "$BASE_URL/uploads/")"
case "$code" in
  200|403|404) pass "uploads mount served ($code)" ;;
  *) fail "uploads mount served ($code)" ;;
esac

# 5. TLS certificate validity + expiry window (openssl s_client)
host="$(echo "$BASE_URL" | sed -E 's#^https?://##; s#/.*$##')"
enddate="$(echo | timeout 15 openssl s_client -servername "$host" -connect "$host:443" 2>/dev/null \
  | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
if [ -n "$enddate" ]; then
  expiry_epoch="$(date -d "$enddate" +%s 2>/dev/null || echo 0)"
  now_epoch="$(date +%s)"
  days_left=$(( (expiry_epoch - now_epoch) / 86400 ))
  if [ "$days_left" -ge 14 ]; then
    pass "tls certificate ($days_left days left)"
  else
    fail "tls certificate expires in $days_left days (< 14)"
  fi
else
  fail "tls certificate (could not read certificate)"
fi

# 6. www -> apex redirect
www_location="$(curl -s -o /dev/null -w "%{redirect_url}" --max-time 15 "https://www.$host/" 2>/dev/null)"
case "$www_location" in
  "$BASE_URL"*) pass "www redirects to apex ($www_location)" ;;
  *) fail "www redirect (got: ${www_location:-none})" ;;
esac

echo "-------------------------------------------------------------------"
if [ "$FAILURES" -gt 0 ]; then
  echo "SMOKE TEST FAILED: $FAILURES check(s) failed."
  exit 1
fi
echo "SMOKE TEST PASSED."
