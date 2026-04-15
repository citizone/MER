#!/bin/bash

# Script để test API với Newman (Postman CLI)
# Yêu cầu: npm install -g newman
# Sử dụng: ./test-api-newman.sh

cd "$(dirname "$0")/apps/backend"

echo "🧪 Test API với Newman (Postman CLI)..."
echo ""

# Kiểm tra Newman đã được cài đặt chưa
if ! command -v newman &> /dev/null; then
    echo "❌ Newman chưa được cài đặt."
    echo "📦 Cài đặt Newman: npm install -g newman"
    exit 1
fi

# Generate collection trước khi chạy
echo "🛠️ Generate API docs + collection..."
php artisan scribe:generate --no-interaction --no-extraction

# Chạy Postman collection
echo "📮 Chạy Postman collection..."
newman run storage/app/scribe/collection.json \
    --reporters cli,json \
    --reporter-json-export storage/logs/newman-report.json

# Kiểm tra kết quả
if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Tất cả API tests đã pass!"
    echo "📊 Report: apps/backend/storage/logs/newman-report.json"
else
    echo ""
    echo "❌ Có tests bị fail. Vui lòng kiểm tra lại."
    exit 1
fi
