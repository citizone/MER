#!/bin/bash

# Script để test tất cả API endpoints
# Sử dụng: ./test-api.sh

cd "$(dirname "$0")/apps/backend"

echo "🧪 Bắt đầu test API..."
echo ""

# Chạy PHPUnit tests
echo "📋 Chạy PHPUnit tests..."
php artisan test --testsuite=Feature --filter=ApiDocumentationTest

# Kiểm tra kết quả
if [ $? -eq 0 ]; then
    echo ""
    echo "✅ Tất cả tests đã pass!"
    echo ""
    echo "📚 API Documentation: http://localhost/docs"
    echo "📄 OpenAPI Spec: http://localhost/docs/openapi.yaml"
    echo "📮 Postman Collection: http://localhost/docs/collection.json"
else
    echo ""
    echo "❌ Có tests bị fail. Vui lòng kiểm tra lại."
    exit 1
fi
