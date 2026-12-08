#!/usr/bin/env bash
# ─────────────────────────────────────────────────────────────────────────────
# sync-template-assets.sh — copy the Velzon template's BINARY assets from
# template_admin/ into frontend/ before the first build on a fresh clone.
#
# Why this exists: frontend/ was scaffolded from template_admin/ through a
# text-only channel, so every text source (layouts, components, styles,
# config) is committed here, but binary files (font files, raster images,
# favicon) are not duplicated in git. template_admin/ remains the single
# source of truth for those binaries; this script mirrors the ones the
# admin shell references:
#
#   template_admin/public/fonts/**            -> frontend/public/fonts/
#   template_admin/public/images/** (binary)  -> frontend/public/images/
#   template_admin/src/assets/fonts/**        -> frontend/src/assets/fonts/
#   template_admin/src/assets/images/**       -> frontend/src/assets/images/
#   template_admin/src/app/favicon.ico        -> frontend/src/app/favicon.ico
#
# The script is idempotent and never deletes anything. Run from anywhere:
#   bash frontend/scripts/sync-template-assets.sh
# ─────────────────────────────────────────────────────────────────────────────
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SRC="$REPO_ROOT/template_admin"
DST="$REPO_ROOT/frontend"

if [ ! -d "$SRC" ]; then
  echo "template_admin/ not found next to frontend/ — run inside the MER repo." >&2
  exit 1
fi

copy_tree() {
  local from="$1" to="$2"
  if [ -d "$from" ]; then
    mkdir -p "$to"
    cp -rn "$from"/. "$to"/ 2>/dev/null || cp -r "$from"/. "$to"/
    echo "synced $from -> $to"
  fi
}

copy_tree "$SRC/public/fonts" "$DST/public/fonts"
copy_tree "$SRC/public/images" "$DST/public/images"
copy_tree "$SRC/src/assets/fonts" "$DST/src/assets/fonts"
copy_tree "$SRC/src/assets/images" "$DST/src/assets/images"

if [ -f "$SRC/src/app/favicon.ico" ]; then
  cp -n "$SRC/src/app/favicon.ico" "$DST/src/app/favicon.ico" || true
  echo "synced favicon.ico"
fi

echo "Done. Binary template assets are in place; you can now build frontend/."
