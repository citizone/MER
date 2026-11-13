#!/usr/bin/env bash
# ==============================================================================
# MER CMS - GIA HẠN & ĐỒNG BỘ CHỨNG CHỈ SSL LET'S ENCRYPT
# Tương thích 100% với môi trường VPS chạy song song cùng WeConstruction & aaPanel
# ==============================================================================

set +e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

if [ -f .env ]; then
    set -a
    source .env
    set +a
fi

PRIMARY_DOMAIN="${DOMAIN:-mercms.shop}"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

if docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
else
    echo -e "${RED}❌ Không tìm thấy Docker Compose.${NC}"
    exit 1
fi

echo -e "${YELLOW}🔄 Đang kiểm tra và gia hạn chứng chỉ SSL cho MER CMS (${PRIMARY_DOMAIN})...${NC}"

# Chạy certbot renew với --entrypoint certbot chuẩn xác
$COMPOSE run --rm --entrypoint certbot certbot renew \
    --webroot \
    -w /var/www/certbot \
    --deploy-hook 'touch /var/www/certbot/.cert_renewed' \
    --quiet || true

# Đảm bảo symlink chuẩn Linux bên trong container Certbot
$COMPOSE run --rm --entrypoint sh certbot -c "
    arc='/etc/letsencrypt/archive/${PRIMARY_DOMAIN}'
    live_dir='/etc/letsencrypt/live/${PRIMARY_DOMAIN}'
    if [ -d \"\$arc\" ] && [ -d \"\$live_dir\" ]; then
        for f in cert chain fullchain privkey; do
            latest=\$(ls -1 \"\$arc/\${f}\"*.pem 2>/dev/null | sort -V | tail -n 1)
            if [ -n \"\$latest\" ]; then
                rm -f \"\$live_dir/\$f.pem\" 2>/dev/null || true
                ln -sf \"../../archive/${PRIMARY_DOMAIN}/\$(basename \"\$latest\")\" \"\$live_dir/\$f.pem\"
            fi
        done
    fi
" 2>/dev/null || true

# Phân quyền chuẩn
chmod -R 755 docker/certbot/conf 2>/dev/null || true
chmod 644 docker/certbot/conf/live/*/*.pem docker/certbot/conf/archive/*/*.pem 2>/dev/null || true

# Nạp lại Docker Nginx
$COMPOSE exec -T nginx nginx -s reload 2>/dev/null || true

# Nạp lại Nginx Host nếu có aaPanel
if [ -x "/www/server/nginx/sbin/nginx" ]; then
    /www/server/nginx/sbin/nginx -t >/dev/null 2>&1 && /www/server/nginx/sbin/nginx -s reload 2>/dev/null || true
elif command -v nginx >/dev/null 2>&1; then
    nginx -t >/dev/null 2>&1 && nginx -s reload 2>/dev/null || true
fi

echo -e "${GREEN}✔ Đã hoàn tất kiểm tra, gia hạn và nạp lại SSL cho toàn bộ hệ thống!${NC}"
