#!/usr/bin/env bash

# MER Plugin Build & Deploy Script
set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND_DIR="$(cd "$PLUGIN_DIR/../../.." && pwd)"
LEGACY_PUBLIC_DIR="$BACKEND_DIR/public/vendor/core/plugins/mer"

echo "[MER] Building plugin bundles..."
cd "$PLUGIN_DIR"

if ! command -v pnpm >/dev/null 2>&1; then
    echo "[MER] Error: pnpm is required for legacy bundle build."
    exit 1
fi

if [ ! -d "node_modules" ]; then
    echo "[MER] Installing plugin dependencies..."
    pnpm install --no-frozen-lockfile
fi

echo "[MER] Building legacy workspace bundle (/admin/mer)..."
pnpm run build

MAIN_JS=$(ls "$PLUGIN_DIR"/public/build/assets/main-*.js 2>/dev/null | head -1 | xargs basename || true)
MAIN_CSS=$(ls "$PLUGIN_DIR"/public/build/assets/main-*.css 2>/dev/null | head -1 | xargs basename || true)

if [ -z "$MAIN_JS" ] || [ -z "$MAIN_CSS" ]; then
    echo "[MER] Error: legacy build files not found."
    exit 1
fi

echo "[MER] Legacy assets:"
echo "  JS:  $MAIN_JS"
echo "  CSS: $MAIN_CSS"

VIEW_FILE="$PLUGIN_DIR/resources/views/workspace/index.blade.php"
cat > "$VIEW_FILE" << EOF
<!DOCTYPE html>
<html lang="vi">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <title>MER Admin - Modern Workspace</title>
    <link rel="stylesheet" href="{{ asset('vendor/core/plugins/mer/build/assets/$MAIN_CSS') }}">
</head>
<body>
    <div id="mer-app"></div>
    <script type="module" crossorigin src="{{ asset('vendor/core/plugins/mer/build/assets/$MAIN_JS') }}"></script>
</body>
</html>
EOF

echo "[MER] Updated blade entry for legacy workspace."

echo "[MER] Syncing legacy workspace bundle to public/vendor..."
if mkdir -p "$LEGACY_PUBLIC_DIR" \
    && rm -rf "$LEGACY_PUBLIC_DIR/build" 2>/dev/null \
    && cp -r "$PLUGIN_DIR/public/build" "$LEGACY_PUBLIC_DIR/" 2>/dev/null; then
    if command -v chown >/dev/null 2>&1; then
        chown -R www:www "$LEGACY_PUBLIC_DIR" 2>/dev/null || true
    fi
    chmod -R 755 "$LEGACY_PUBLIC_DIR" 2>/dev/null || true
else
    echo "[MER] Warning: skip syncing legacy bundle (permission denied on $LEGACY_PUBLIC_DIR)."
fi

if [ -f "$BACKEND_DIR/artisan" ]; then
    echo "[MER] Clearing Laravel cache..."
    (
      cd "$BACKEND_DIR"
      php artisan view:clear || true
      php artisan config:clear || true
    ) || echo "[MER] Warning: skip cache clear (permission denied)."
fi

echo "[MER] Building and deploying new SPA workspace (/mer-admin)..."
bash "$PLUGIN_DIR/deploy.sh"

echo "[MER] Completed."
echo "  - https://api.victormer.com/admin/mer"
echo "  - https://api.victormer.com/mer-admin/"
