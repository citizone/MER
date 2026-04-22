#!/usr/bin/env bash

set -euo pipefail

PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SPA_DIR="$PLUGIN_DIR/resources/admin-spa"
SOURCE_DIR="$PLUGIN_DIR/public/mer-admin"
TARGET_DIR="$PLUGIN_DIR/../../../public/mer-admin"

install_dependencies() {
    if command -v npm >/dev/null 2>&1; then
        npm install --ignore-scripts --no-audit --fund=false
        return 0
    fi

    if command -v pnpm >/dev/null 2>&1; then
        pnpm install --no-frozen-lockfile
        return 0
    fi

    echo "[MER] Error: npm/pnpm is required to build admin-spa."
    exit 1
}

build_spa() {
    if command -v npm >/dev/null 2>&1; then
        npm run build
    else
        pnpm run build
    fi
}

echo "[MER] Building admin-spa for /mer-admin ..."
cd "$SPA_DIR"
install_dependencies
build_spa

if [ ! -f "$SOURCE_DIR/index.html" ]; then
    echo "[MER] Error: missing build artifact at $SOURCE_DIR/index.html"
    exit 1
fi

echo "[MER] Syncing static files to $TARGET_DIR ..."
rm -rf "$TARGET_DIR"
mkdir -p "$(dirname "$TARGET_DIR")"
cp -R "$SOURCE_DIR" "$TARGET_DIR"

echo "[MER] Deploy completed: https://api.victormer.com/mer-admin/"
