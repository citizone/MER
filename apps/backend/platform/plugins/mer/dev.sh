#!/bin/bash

# MER Plugin Development Watch Script
set -e

PLUGIN_DIR="/www/wwwroot/api.victormer.com/apps/backend/platform/plugins/mer"

echo "🔥 Starting MER Plugin development server..."
echo "📍 Plugin directory: $PLUGIN_DIR"
echo ""
echo "⚠️  Note: This will start Vite dev server on port 5173"
echo "   You need to update the view to use @vite directive for hot reload"
echo ""

cd "$PLUGIN_DIR"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    pnpm install
fi

# Start dev server
pnpm dev
