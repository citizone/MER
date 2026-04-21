#!/bin/bash

# MER Admin - Quick Deploy Script

set -e

echo "🚀 Building MER Admin SPA..."

cd "$(dirname "$0")/resources/admin-spa"

# Build
npm run build

# Deploy
echo "📦 Deploying to public..."
rm -rf ../../../../../public/mer-admin
cp -r ../../public/mer-admin ../../../../../public/

echo "✅ Deployed successfully!"
echo "🌐 Visit: https://api.victormer.com/mer-admin/"
