#!/bin/bash

# MER Plugin Build & Deploy Script
set -e

PLUGIN_DIR="/www/wwwroot/api.victormer.com/apps/backend/platform/plugins/mer"
PUBLIC_DIR="/www/wwwroot/api.victormer.com/apps/backend/public/vendor/core/plugins/mer"

echo "🚀 Building MER Plugin..."

cd "$PLUGIN_DIR"

# Install dependencies if needed
if [ ! -d "node_modules" ]; then
    echo "📦 Installing dependencies..."
    pnpm install
fi

# Build assets
echo "🔨 Building assets..."
pnpm build

# Create public directory if not exists
echo "📁 Creating public directory..."
mkdir -p "$PUBLIC_DIR"

# Copy build files
echo "📋 Copying build files..."
rm -rf "$PUBLIC_DIR/build"
cp -r "$PLUGIN_DIR/public/build" "$PUBLIC_DIR/"

# Get latest asset hashes
MAIN_JS=$(ls "$PUBLIC_DIR/build/assets/main-"*.js 2>/dev/null | head -1 | xargs basename)
MAIN_CSS=$(ls "$PUBLIC_DIR/build/assets/main-"*.css 2>/dev/null | head -1 | xargs basename)

if [ -z "$MAIN_JS" ] || [ -z "$MAIN_CSS" ]; then
    echo "❌ Error: Build files not found!"
    exit 1
fi

echo "✅ Found assets:"
echo "   JS:  $MAIN_JS"
echo "   CSS: $MAIN_CSS"

# Update view with new hashes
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

echo "✅ Updated view file with new asset hashes"

# Set correct permissions
echo "🔐 Setting permissions..."
chown -R www:www "$PUBLIC_DIR"
chmod -R 755 "$PUBLIC_DIR"

# Clear Laravel cache
echo "🧹 Clearing Laravel cache..."
cd /www/wwwroot/api.victormer.com/apps/backend
php artisan view:clear
php artisan config:clear

echo "✅ MER Plugin build completed successfully!"
echo ""
echo "🌐 Access: https://api.victormer.com/admin/mer"
