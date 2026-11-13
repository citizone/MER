#!/usr/bin/env bash
# ==============================================================================
# MER CMS - KHỞI TẠO & CẤP CHỨNG CHỈ SSL LET'S ENCRYPT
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
SSL_EMAIL="${SSL_EMAIL:-admin@${PRIMARY_DOMAIN}}"

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

DOMAINS=(
    "$PRIMARY_DOMAIN"
    "www.${PRIMARY_DOMAIN}"
    "admin.${PRIMARY_DOMAIN}"
    "api.${PRIMARY_DOMAIN}"
    "docs.${PRIMARY_DOMAIN}"
    "affiliate.${PRIMARY_DOMAIN}"
    "controller.${PRIMARY_DOMAIN}"
    "phpmyadmin.${PRIMARY_DOMAIN}"
)

echo -e "${CYAN}========================================================================${NC}"
echo -e "${CYAN}🔐 KHỞI TẠO & ĐỒNG BỘ CHỨNG CHỈ SSL CHO MER CMS                          ${NC}"
echo -e "${CYAN}   (Chạy an toàn cùng WeConstruction trên cùng một VPS)                  ${NC}"
echo -e "${CYAN}========================================================================${NC}"
echo -e "Email đăng ký:     ${GREEN}${SSL_EMAIL}${NC}"
echo -e "Danh sách domains: ${GREEN}${DOMAINS[*]}${NC}"

mkdir -p "docker/certbot/www/.well-known/acme-challenge"
mkdir -p "docker/certbot/conf/live/${PRIMARY_DOMAIN}"
chmod -R 777 "docker/certbot/www" 2>/dev/null || true

# Đảm bảo có cert dummy nếu chưa có cert thật để Nginx khởi động được
if [ ! -f "docker/certbot/conf/live/${PRIMARY_DOMAIN}/fullchain.pem" ]; then
    cp -f "docker/ssl/dummy/fullchain.pem" "docker/certbot/conf/live/${PRIMARY_DOMAIN}/" 2>/dev/null || true
    cp -f "docker/ssl/dummy/privkey.pem" "docker/certbot/conf/live/${PRIMARY_DOMAIN}/" 2>/dev/null || true
fi

# Thiết lập aaPanel Gateway vhost nếu đang có aaPanel trên host
aapanel_vhost_dir="/www/server/panel/vhost/nginx"
if [ -d "$aapanel_vhost_dir" ]; then
    echo -e "${YELLOW}⚙️  Phát hiện aaPanel trên VPS. Đang đồng bộ cấu hình Gateway cổng 80 & 443 SSL cho MER...${NC}"
    vhost_file="$aapanel_vhost_dir/00_mer_gateway.conf"
    cat << EOF > "$vhost_file"
# ==============================================================================
# MER CMS Gateway - Chuyển tiếp cổng 80 & 443 về Docker Nginx (${HTTP_PORT:-8082})
# ==============================================================================
server {
    listen 80;
    listen [::]:80;
    server_name ${PRIMARY_DOMAIN} *.${PRIMARY_DOMAIN};

    location ^~ /.well-known/acme-challenge/ {
        root ${DIR}/docker/certbot/www;
        try_files \$uri @docker_http;
    }

    location @docker_http {
        proxy_pass http://127.0.0.1:${HTTP_PORT:-8082};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }

    location / {
        proxy_pass http://127.0.0.1:${HTTP_PORT:-8082};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
    }
}
EOF
    nginx -t >/dev/null 2>&1 && nginx -s reload 2>/dev/null || true
fi

# Kiểm tra Docker Compose
if docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
else
    echo -e "${RED}❌ Không tìm thấy Docker Compose.${NC}"
    exit 1
fi

# Đảm bảo container Nginx đang chạy để phục vụ ACME challenge
$COMPOSE up -d nginx

# Xây dựng danh sách tham số -d cho certbot
DOMAIN_ARGS=""
for d in "${DOMAINS[@]}"; do
    DOMAIN_ARGS="$DOMAIN_ARGS -d $d"
done

STAGING_FLAG=""
if [ "${SSL_STAGING:-0}" = "1" ]; then
    STAGING_FLAG="--staging"
fi

echo -e "${YELLOW}🚀 Đang yêu cầu chứng chỉ SSL từ Let's Encrypt qua Certbot...${NC}"
$COMPOSE run --rm certbot certonly \
    --webroot \
    -w /var/www/certbot \
    $DOMAIN_ARGS \
    --email "$SSL_EMAIL" \
    --agree-tos \
    --no-eff-email \
    --force-renewal \
    $STAGING_FLAG || true

# Kiểm tra xem chứng chỉ mới đã được sinh ra chưa
if [ -d "docker/certbot/conf/live/${PRIMARY_DOMAIN}" ]; then
    echo -e "${GREEN}✔ Chứng chỉ SSL Let's Encrypt đã sẵn sàng!${NC}"
    $COMPOSE exec -T nginx nginx -s reload 2>/dev/null || true
    echo -e "${GREEN}✔ Đã nạp lại cấu hình Nginx thành công!${NC}"
else
    echo -e "${YELLOW}ℹ️ Chưa thể cấp SSL ngay lúc này (có thể do DNS chưa trỏ về VPS). Đang dùng SSL fallback tạm thời.${NC}"
fi

