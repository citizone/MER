#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# sync-landing-assets.sh — copy the Velzon template's BINARY assets that the
# public landing page (apps/web) references from template_admin/ before
# building the web app on a fresh clone / the VPS.
#
# Why this exists: the landing page was extracted from template_admin/
# through a text-only channel, so every text source (component, SCSS,
# compiled CSS, SVG logos) is committed, but binary files (icon fonts,
# raster images) are not duplicated in git. template_admin/ remains the
# single source of truth for those binaries; this script mirrors only the
# ones the landing page uses:
#
#   template_admin/public/fonts/remixicon.*            -> apps/web/public/fonts/
#   template_admin/public/images/landing/**            -> apps/web/public/images/landing/
#   template_admin/public/images/modal-bg.png          -> apps/web/public/images/
#
# The script is idempotent and never deletes anything. Run from anywhere:
#   bash apps/web/scripts/sync-landing-assets.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
SRC="$REPO_ROOT/template_admin/public"
DST="$REPO_ROOT/apps/web/public"

if [ ! -d "$SRC" ]; then
  echo "template_admin/public not found — run inside the MER repo." >&2
  exit 1
fi

mkdir -p "$DST/fonts" "$DST/images/landing"

for font in remixicon.eot remixicon.woff2 remixicon.woff remixicon.ttf remixicon.svg; do
  if [ -f "$SRC/fonts/$font" ]; then
    cp -n "$SRC/fonts/$font" "$DST/fonts/$font" 2>/dev/null || cp "$SRC/fonts/$font" "$DST/fonts/$font"
    echo "synced fonts/$font"
  fi
done

if [ -d "$SRC/images/landing" ]; then
  cp -rn "$SRC/images/landing"/. "$DST/images/landing"/ 2>/dev/null || cp -r "$SRC/images/landing"/. "$DST/images/landing"/
  echo "synced images/landing/"
fi

if [ -f "$SRC/images/modal-bg.png" ]; then
  cp -n "$SRC/images/modal-bg.png" "$DST/images/modal-bg.png" 2>/dev/null || cp "$SRC/images/modal-bg.png" "$DST/images/modal-bg.png"
  echo "synced images/modal-bg.png"
fi

echo "Done. Landing binary assets are in place; you can now build apps/web."
