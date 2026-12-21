#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# build-landing-css.sh — regenerate apps/web/public/landing.css from the
# extracted Velzon SCSS sources in apps/web/src/assets/scss/.
#
# The apex web app is part of the pnpm monorepo and intentionally carries no
# Sass/Bootstrap dependencies of its own, so the landing stylesheet is
# compiled ahead of time with the template's own toolchain versions
# (sass + bootstrap, matching frontend/package.json) in a throwaway npm
# environment, and the compiled CSS is committed.
#
# The Remix Icon @font-face in the template SCSS uses relative paths
# (../../../fonts/...); the compiled output is rewritten to the absolute
# /fonts/ path that apps/web/public/fonts/ is served from (assets are
# mirrored there by scripts/sync-landing-assets.sh).
#
# Run from anywhere:  bash apps/web/scripts/build-landing-css.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

WEB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SASS_VERSION="1.89.0"
BOOTSTRAP_VERSION="5.3.8"

TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

cd "$TMP_DIR"
npm init -y >/dev/null 2>&1
npm install --no-audit --no-fund "sass@$SASS_VERSION" "bootstrap@$BOOTSTRAP_VERSION" >/dev/null

"$TMP_DIR/node_modules/.bin/sass" \
  --load-path="$WEB_DIR/src/assets/scss" \
  --load-path="$TMP_DIR/node_modules" \
  --style=compressed \
  --no-source-map \
  --quiet \
  "$WEB_DIR/src/assets/scss/landing.scss" \
  "$WEB_DIR/public/landing.css"

sed -i 's|\.\./\.\./\.\./fonts/|/fonts/|g' "$WEB_DIR/public/landing.css"

echo "Regenerated $WEB_DIR/public/landing.css"
