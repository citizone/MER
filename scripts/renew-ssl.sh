#!/usr/bin/env bash
# ==============================================================================
# MER CMS - GIA HẠN CHỨNG CHỈ SSL LET'S ENCRYPT
# ==============================================================================

set +e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

if docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
else
    echo "❌ Không tìm thấy Docker Compose."
    exit 1
fi

echo "🔄 Đang gia hạn chứng chỉ SSL cho MER CMS..."
$COMPOSE run --rm certbot renew --webroot -w /var/www/certbot --quiet || true

$COMPOSE exec -T nginx nginx -s reload 2>/dev/null || true
echo "✔ Đã hoàn tất kiểm tra và gia hạn SSL!"

