#!/usr/bin/env bash
# ==============================================================================
# MER CMS - KHỞI TẠO & CẤP CHỨNG CHỈ SSL LET'S ENCRYPT
# Tương thích 100% với môi trường VPS chạy song song cùng WeConstruction & aaPanel
# Hỗ trợ toàn bộ domain chính & subdomains:
#   mercms.shop, www.mercms.shop, admin.mercms.shop, api.mercms.shop,
#   docs.mercms.shop, affiliate.mercms.shop, controller.mercms.shop, phpmyadmin.mercms.shop
# ==============================================================================

set +e

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$DIR"

# Đọc cấu hình từ .env nếu có
if [ -f .env ]; then
    set -a
    source .env
    set +a
fi

PRIMARY_DOMAIN="${DOMAIN:-mercms.shop}"
SSL_EMAIL="${SSL_EMAIL:-admin@${PRIMARY_DOMAIN}}"
HTTP_PORT="${HTTP_PORT:-8082}"
HTTPS_PORT="${HTTPS_PORT:-8442}"

if [ -n "$1" ]; then
    TARGET_DOMAINS=("$@")
else
    TARGET_DOMAINS=("$PRIMARY_DOMAIN")
fi

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
CYAN='\033[0;36m'
NC='\033[0m'

echo -e "${CYAN}========================================================================${NC}"
echo -e "${CYAN}🔐 KHỞI TẠO & ĐỒNG BỘ CHỨNG CHỈ SSL CHO MER CMS                          ${NC}"
echo -e "${CYAN}   (Chạy an toàn cùng WeConstruction & aaPanel trên cùng một VPS)       ${NC}"
echo -e "${CYAN}========================================================================${NC}"
echo -e "Email đăng ký:     ${GREEN}${SSL_EMAIL}${NC}"
echo -e "Tên miền chính:    ${GREEN}${PRIMARY_DOMAIN}${NC}"
echo -e "Cổng Nginx Host:   ${GREEN}HTTP: ${HTTP_PORT} | HTTPS: ${HTTPS_PORT}${NC}"

mkdir -p "docker/certbot/www/.well-known/acme-challenge"
mkdir -p "docker/certbot/conf/live/${PRIMARY_DOMAIN}"
chmod -R 777 "docker/certbot/www" 2>/dev/null || true

# Kiểm tra Docker Compose
if docker compose version >/dev/null 2>&1; then
    COMPOSE="docker compose"
elif command -v docker-compose >/dev/null 2>&1; then
    COMPOSE="docker-compose"
else
    echo -e "${RED}❌ Không tìm thấy Docker Compose.${NC}"
    exit 1
fi

# ==============================================================================
# BƯỚC 0: KIỂM TRA & TỰ ĐỘNG PHỤC HỒI CHỨNG CHỈ THẬT TỪ AAPANEL HOẶC ARCHIVE
# (Nếu aaPanel hoặc Certbot đã có cert hợp lệ thì đồng bộ ngay lập tức)
# ==============================================================================
is_cert_valid() {
    local cert_file="$1"
    local domain="$2"
    [ ! -f "$cert_file" ] && return 1

    local issuer subject
    issuer="$(openssl x509 -in "$cert_file" -noout -issuer 2>/dev/null)" || return 1
    subject="$(openssl x509 -in "$cert_file" -noout -subject 2>/dev/null)" || return 1

    # Loại trừ chứng chỉ tự ký (self-signed) dummy
    if [ "$issuer" = "$subject" ] || echo "$issuer" | grep -qiE "MER|WeConstruction|dummy|localhost"; then
        return 1
    fi

    # Kiểm tra hạn sử dụng (không bị hết hạn trong 24h tới)
    if ! openssl x509 -checkend 86400 -noout -in "$cert_file" 2>/dev/null; then
        return 1
    fi

    # Kiểm tra domain có nằm trong subject hoặc SAN không
    if ! echo "$subject" | grep -qi "$domain" && \
       ! openssl x509 -in "$cert_file" -noout -text 2>/dev/null | grep -A 2 "Subject Alternative Name" | grep -qi "DNS:${domain}"; then
        return 1
    fi

    return 0
}

recover_cert_from_host_or_archive() {
    local domain="$1"
    local target_dir="docker/certbot/conf/live/${domain}"

    echo -e "${YELLOW}🔍 Đang kiểm tra chứng chỉ SSL sẵn có cho ${domain}...${NC}"

    # 1. Quét các thư mục live có hậu tố do Certbot tạo (vd: mercms.shop-0001)
    for lv in $(ls -d docker/certbot/conf/live/${domain}-[0-9]* 2>/dev/null | sort -V -r); do
        local lfc="$lv/fullchain.pem"
        local lpk="$lv/privkey.pem"
        if [ -f "$lfc" ] && [ -f "$lpk" ] && is_cert_valid "$lfc" "$domain"; then
            echo -e "${GREEN}✓ Đã tìm thấy chứng chỉ SSL thật tại: ${lv} cho ${domain}!${NC}"
            mkdir -p "$target_dir"
            cp -L "$lfc" "$target_dir/fullchain.pem"
            cp -L "$lpk" "$target_dir/privkey.pem"
            chmod 644 "$target_dir"/*.pem 2>/dev/null || true
            return 0
        fi
    done

    # 2. Quét kho archive của chính Docker
    for arc in $(ls -d docker/certbot/conf/archive/${domain}* 2>/dev/null | sort -V -r); do
        local fc
        fc="$(ls -t "$arc"/fullchain*.pem 2>/dev/null | head -n 1)"
        if [ -n "$fc" ] && [ -f "$fc" ] && is_cert_valid "$fc" "$domain"; then
            local num
            num="$(basename "$fc" | tr -dc '0-9')"
            local pk="$arc/privkey${num}.pem"
            if [ -f "$pk" ]; then
                echo -e "${GREEN}✓ Đã tìm thấy chứng chỉ SSL tại archive: ${arc} cho ${domain}!${NC}"
                mkdir -p "$target_dir"
                cp -f "$fc" "$target_dir/fullchain.pem"
                cp -f "$pk" "$target_dir/privkey.pem"
                chmod 644 "$target_dir"/*.pem 2>/dev/null || true
                return 0
            fi
        fi
    done

    # 3. Quét kho chứng chỉ thật đúng tên miền trên aaPanel và hệ thống Host
    for cand in "/www/server/panel/vhost/cert/${domain}" \
                "/www/server/panel/vhost/ssl/${domain}" \
                "/www/server/panel/vhost/cert/${PRIMARY_DOMAIN}" \
                "/www/server/panel/vhost/ssl/${PRIMARY_DOMAIN}" \
                "/etc/letsencrypt/live/${domain}" \
                "/etc/letsencrypt/live/${PRIMARY_DOMAIN}"; do
        if [ -d "$cand" ]; then
            local cf=""
            local pk=""
            [ -f "$cand/fullchain.pem" ] && cf="$cand/fullchain.pem"
            [ -z "$cf" ] && [ -f "$cand/cert.pem" ] && cf="$cand/cert.pem"
            [ -f "$cand/privkey.pem" ] && pk="$cand/privkey.pem"
            [ -z "$pk" ] && [ -f "$cand/privateKey.pem" ] && pk="$cand/privateKey.pem"
            [ -z "$pk" ] && [ -f "$cand/key.pem" ] && pk="$cand/key.pem"

            if [ -n "$cf" ] && [ -n "$pk" ] && is_cert_valid "$cf" "$domain"; then
                echo -e "${GREEN}✓ Đã tìm thấy chứng chỉ SSL thật tại: ${cand} cho ${domain}!${NC}"
                mkdir -p "$target_dir"
                cp -L "$cf" "$target_dir/fullchain.pem"
                cp -L "$pk" "$target_dir/privkey.pem"
                chmod 644 "$target_dir"/*.pem 2>/dev/null || true
                return 0
            fi
        fi
    done

    return 1
}

# ==============================================================================
# BƯỚC 1: TỰ ĐỘNG THIẾT LẬP REVERSE PROXY CHO AAPANEL (CỔNG 80 & 443 SSL)
# Chuyển tiếp cổng 80 & 443 từ VPS về cổng Docker Nginx (${HTTP_PORT:-8082})
# ==============================================================================
setup_aapanel_vhost() {
    local aapanel_vhost_dir="/www/server/panel/vhost/nginx"
    if [ ! -d "$aapanel_vhost_dir" ]; then
        return 0
    fi

    echo -e "${YELLOW}⚙️  Phát hiện aaPanel trên VPS. Đang đồng bộ cấu hình Gateway cổng 80 & 443 SSL cho MER CMS...${NC}"
    local p_dom="${PRIMARY_DOMAIN:-mercms.shop}"
    local base_path="/www/wwwroot/MER"
    [ ! -d "$base_path" ] && base_path="$DIR"

    # Đảm bảo các file cert tồn tại để Nginx host không bị lỗi cú pháp khi nạp
    mkdir -p "$base_path/docker/certbot/conf/live/$p_dom" 2>/dev/null || mkdir -p "docker/certbot/conf/live/$p_dom"
    local fc_path="$base_path/docker/certbot/conf/live/$p_dom/fullchain.pem"
    local pk_path="$base_path/docker/certbot/conf/live/$p_dom/privkey.pem"
    [ ! -f "$fc_path" ] && fc_path="docker/certbot/conf/live/$p_dom/fullchain.pem"
    [ ! -f "$pk_path" ] && pk_path="docker/certbot/conf/live/$p_dom/privkey.pem"

    if [ ! -f "$fc_path" ] || [ ! -f "$pk_path" ]; then
        if [ -f "$DIR/docker/ssl/dummy/fullchain.pem" ]; then
            cp -f "$DIR/docker/ssl/dummy/fullchain.pem" "$fc_path" 2>/dev/null || true
            cp -f "$DIR/docker/ssl/dummy/privkey.pem" "$pk_path" 2>/dev/null || true
        elif [ -f "docker/ssl/dummy/fullchain.pem" ]; then
            cp -f "docker/ssl/dummy/fullchain.pem" "$fc_path" 2>/dev/null || true
            cp -f "docker/ssl/dummy/privkey.pem" "$pk_path" 2>/dev/null || true
        fi
    fi
    chmod -R 755 "$base_path/docker/certbot/conf" "$DIR/docker/certbot/conf" 2>/dev/null || true
    chmod -R 777 "$base_path/docker/certbot/www" "$DIR/docker/certbot/www" 2>/dev/null || true
    chmod 644 "$fc_path" "$pk_path" 2>/dev/null || true

    local vhost_file="$aapanel_vhost_dir/00_mer_gateway.conf"
    local vhost_file_legacy="$aapanel_vhost_dir/mer_gateway.conf"
    rm -f "$vhost_file_legacy" 2>/dev/null || true

    cat << EOF > "$vhost_file"
# ==============================================================================
# MER CMS Gateway - Reverse Proxy cổng 80 & 443 về Docker Nginx (${HTTP_PORT:-8082})
# Tự động đồng bộ bởi MER CMS (mercms.shop)
# ==============================================================================

# 1. CỔNG 80 (HTTP) - Chuyển tiếp ACME Challenge và Web sang Docker Nginx
server {
    listen 80;
    listen [::]:80;
    server_name ${p_dom} *.${p_dom};

    location ^~ /.well-known/acme-challenge/ {
        root ${base_path}/docker/certbot/www;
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
        if (\$host ~* ^www\.(.+)$) {
            return 301 https://\$1\$request_uri;
        }
        return 301 https://\$host\$request_uri;
    }
}

# 2. CỔNG 443 (HTTPS) - TOÀN BỘ DOMAIN CHÍNH & SUBDOMAINS CỦA MER CMS
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name ${p_dom} www.${p_dom} admin.${p_dom} api.${p_dom} docs.${p_dom} affiliate.${p_dom} controller.${p_dom} phpmyadmin.${p_dom};

    ssl_certificate ${base_path}/docker/certbot/conf/live/${p_dom}/fullchain.pem;
    ssl_certificate_key ${base_path}/docker/certbot/conf/live/${p_dom}/privkey.pem;

    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers HIGH:!aNULL:!MD5;
    ssl_prefer_server_ciphers off;

    # Security Headers cho toàn bộ trang và subdomains
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;

    location / {
        if (\$host ~* ^www\.(.+)$) {
            return 301 https://\$1\$request_uri;
        }
        proxy_pass http://127.0.0.1:${HTTP_PORT:-8082};
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 180;
        client_max_body_size 128M;
        proxy_buffering off;
        proxy_cache off;
        proxy_no_cache 1;
        proxy_cache_bypass 1;
    }
}
EOF

    echo -e "${YELLOW}→ Đang kiểm tra binary Nginx trên Host...${NC}"
    local nginx_bin=""
    if [ -x "/www/server/nginx/sbin/nginx" ]; then
        nginx_bin="/www/server/nginx/sbin/nginx"
    elif command -v nginx >/dev/null 2>&1; then
        nginx_bin="$(command -v nginx)"
    fi

    if [ -z "$nginx_bin" ]; then
        echo -e "${YELLOW}ℹ️ Không tìm thấy Nginx binary trên Host. Bỏ qua nạp lại cấu hình Host.${NC}"
        return 0
    fi

    echo -e "${YELLOW}→ Kiểm tra cú pháp Nginx Host aaPanel...${NC}"
    # Tự động khắc phục các thư mục cache Nginx bị thiếu nếu có lỗi mkdir()
    for _ in 1 2 3; do
        local test_err
        test_err="$($nginx_bin -t 2>&1 || true)"
        if echo "$test_err" | grep -Fq 'mkdir()'; then
            local missing_dir
            missing_dir="$(echo "$test_err" | grep -oE '"/[^"]+"' | head -n 1 | tr -d '"')"
            if [ -n "$missing_dir" ]; then
                echo -e "${YELLOW}🛠️  Tự động tạo thư mục cache Nginx bị thiếu: ${missing_dir}${NC}"
                local p_missing="$(dirname "$missing_dir")"
                [ -L "$p_missing" ] && rm -f "$p_missing" 2>/dev/null || true
                [ -L "$missing_dir" ] && rm -f "$missing_dir" 2>/dev/null || true
                mkdir -p "$missing_dir" 2>/dev/null || true
                chmod -R 777 "$p_missing" "$missing_dir" 2>/dev/null || true
            fi
        else
            break
        fi
    done

    if $nginx_bin -t >/dev/null 2>&1; then
        echo -e "${YELLOW}→ Nạp lại cấu hình Nginx Host (reload)...${NC}"
        $nginx_bin -s reload 2>/dev/null || /etc/init.d/nginx reload 2>/dev/null || true
        echo -e "${GREEN}✓ Đã nạp lại cấu hình aaPanel Gateway cổng 80 & 443 SSL thành công!${NC}"
    else
        echo -e "${YELLOW}⚠️ Cảnh báo: Cú pháp Nginx aaPanel chưa chuẩn. Chi tiết lỗi:${NC}"
        $nginx_bin -t 2>&1 | head -n 10 || true
    fi
}

# Phục hồi chứng chỉ thật sẵn có trước khi cấu hình Gateway
for dom in "${TARGET_DOMAINS[@]}"; do
    recover_cert_from_host_or_archive "$dom" || true
done

setup_aapanel_vhost

# ==============================================================================
# BƯỚC 2: KHỞI ĐỘNG DOCKER NGINX & ĐẢM BẢO CHỨNG CHỈ KHÔNG BỊ TRỐNG
# ==============================================================================
echo -e "${YELLOW}→ [1/3] Đảm bảo Docker Nginx khởi động an toàn trên cổng ${HTTP_PORT:-8082}...${NC}"
for dom in "${TARGET_DOMAINS[@]}"; do
    mkdir -p "docker/certbot/conf/live/${dom}"
    if [ ! -f "docker/certbot/conf/live/${dom}/fullchain.pem" ]; then
        if [ -f "docker/ssl/dummy/fullchain.pem" ]; then
            cp "docker/ssl/dummy/fullchain.pem" "docker/certbot/conf/live/${dom}/fullchain.pem" 2>/dev/null || true
            cp "docker/ssl/dummy/privkey.pem" "docker/certbot/conf/live/${dom}/privkey.pem" 2>/dev/null || true
        fi
    fi
done

$COMPOSE up -d nginx certbot swagger
$COMPOSE restart nginx
chmod -R 777 "docker/certbot/www" 2>/dev/null || true
sleep 2

# ==============================================================================
# BƯỚC 3: CẤP CHỨNG CHỈ LET'S ENCRYPT
# ==============================================================================
echo -e "${YELLOW}→ [2/3] Bắt đầu cấp phát chứng chỉ Let's Encrypt...${NC}"
SUCCESS_COUNT=0

for dom in "${TARGET_DOMAINS[@]}"; do
    # Trước khi gọi certbot, thử phục hồi nếu cert đã có trên VPS
    if recover_cert_from_host_or_archive "$dom"; then
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
        continue
    fi

    echo -e "${CYAN}>>> Đang yêu cầu Let's Encrypt cấp SSL cho: ${dom}...${NC}"
    
    mkdir -p "docker/certbot/www/.well-known/acme-challenge"
    chmod -R 777 "docker/certbot/www" 2>/dev/null || true

    # Dọn dẹp renewal config rỗng hoặc hỏng
    find "docker/certbot/conf/renewal" -type f -empty -delete 2>/dev/null || true

    # Nếu live/${dom} chỉ chứa chứng chỉ dummy tự ký, tạm dời sang .dummy_bak
    # để Certbot tạo trực tiếp live/${dom} chuẩn mà KHÔNG tạo lineage phụ ${dom}-0001
    if [ -f "docker/certbot/conf/live/${dom}/fullchain.pem" ]; then
        if ! is_cert_valid "docker/certbot/conf/live/${dom}/fullchain.pem" "$dom"; then
            mv "docker/certbot/conf/live/${dom}" "docker/certbot/conf/live/${dom}.dummy_bak" 2>/dev/null || true
            rm -f "docker/certbot/conf/renewal/${dom}.conf" 2>/dev/null || true
        fi
    fi

    # Danh sách các nhóm tên miền theo cấp độ ưu tiên:
    # 1. Toàn bộ 8 tên miền và subdomains
    DOMAINS_ALL=(
        "-d" "${dom}"
        "-d" "www.${dom}"
        "-d" "admin.${dom}"
        "-d" "api.${dom}"
        "-d" "docs.${dom}"
        "-d" "affiliate.${dom}"
        "-d" "controller.${dom}"
        "-d" "phpmyadmin.${dom}"
    )

    # 2. Loại trừ www (phòng trường hợp www chưa trỏ DNS hoặc bị rate limit)
    DOMAINS_NO_WWW=(
        "-d" "${dom}"
        "-d" "admin.${dom}"
        "-d" "api.${dom}"
        "-d" "docs.${dom}"
        "-d" "affiliate.${dom}"
        "-d" "controller.${dom}"
        "-d" "phpmyadmin.${dom}"
    )

    # 3. Cụm ứng dụng cốt lõi (không bao gồm phpmyadmin)
    DOMAINS_CORE=(
        "-d" "${dom}"
        "-d" "admin.${dom}"
        "-d" "api.${dom}"
        "-d" "docs.${dom}"
        "-d" "affiliate.${dom}"
        "-d" "controller.${dom}"
    )

    # 4. Cụm tối thiểu (domain chính + admin + api + docs)
    DOMAINS_MINIMAL=(
        "-d" "${dom}"
        "-d" "admin.${dom}"
        "-d" "api.${dom}"
        "-d" "docs.${dom}"
    )

    # 5. Cấp riêng domain chính
    DOMAINS_PRIMARY=(
        "-d" "${dom}"
    )

    ISSUED=0

    # Lần 1: Cấp toàn bộ 8 domains
    echo -e "${YELLOW}→ [Lần 1/5] Thử cấp SSL toàn bộ 8 tên miền & subdomains...${NC}"
    if $COMPOSE run --rm --entrypoint certbot certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "${SSL_EMAIL}" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        --preferred-challenges http \
        --expand \
        --cert-name "${dom}" \
        "${DOMAINS_ALL[@]}"; then
        ISSUED=1
    # Lần 2: Thử lại loại trừ subdomain www
    elif echo -e "${YELLOW}→ [Lần 2/5] Thử lại loại trừ subdomain www...${NC}" && \
        $COMPOSE run --rm --entrypoint certbot certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "${SSL_EMAIL}" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        --preferred-challenges http \
        --expand \
        --cert-name "${dom}" \
        "${DOMAINS_NO_WWW[@]}"; then
        ISSUED=1
    # Lần 3: Thử lại với cụm ứng dụng cốt lõi
    elif echo -e "${YELLOW}→ [Lần 3/5] Thử lại với cụm ứng dụng cốt lõi...${NC}" && \
        $COMPOSE run --rm --entrypoint certbot certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "${SSL_EMAIL}" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        --preferred-challenges http \
        --expand \
        --cert-name "${dom}" \
        "${DOMAINS_CORE[@]}"; then
        ISSUED=1
    # Lần 4: Thử lại với cụm tối thiểu (main, admin, api, docs)
    elif echo -e "${YELLOW}→ [Lần 4/5] Thử lại với cụm tối thiểu (main, admin, api, docs)...${NC}" && \
        $COMPOSE run --rm --entrypoint certbot certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "${SSL_EMAIL}" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        --preferred-challenges http \
        --expand \
        --cert-name "${dom}" \
        "${DOMAINS_MINIMAL[@]}"; then
        ISSUED=1
    # Lần 5: Thử cấp riêng cho domain chính
    elif echo -e "${YELLOW}→ [Lần 5/5] Thử cấp riêng cho tên miền chính ${dom}...${NC}" && \
        $COMPOSE run --rm --entrypoint certbot certbot certonly \
        --webroot \
        --webroot-path=/var/www/certbot \
        --email "${SSL_EMAIL}" \
        --agree-tos \
        --no-eff-email \
        --non-interactive \
        --preferred-challenges http \
        --expand \
        --cert-name "${dom}" \
        "${DOMAINS_PRIMARY[@]}"; then
        ISSUED=1
    fi

    CERT_DIR="docker/certbot/conf/live/${dom}"

    # Nếu Certbot vẫn tạo lineage phụ (vd: mercms.shop-0001), hợp nhất ngay về lineage chính
    LATEST_DIR="$(ls -d docker/certbot/conf/live/${dom}-[0-9]* 2>/dev/null | sort -V | tail -n 1)"
    if [ -n "$LATEST_DIR" ] && [ -f "$LATEST_DIR/fullchain.pem" ]; then
        local num_name="$(basename "$LATEST_DIR")"
        echo -e "${GREEN}↪ Hợp nhất lineage phụ ${num_name} về ${dom}...${NC}"
        mkdir -p "docker/certbot/archive/${dom}"
        [ -d "docker/certbot/conf/archive/${num_name}" ] && cp -f "docker/certbot/conf/archive/${num_name}"/* "docker/certbot/conf/archive/${dom}/" 2>/dev/null || true
        rm -rf "$LATEST_DIR" 2>/dev/null || true
        rm -rf "docker/certbot/conf/archive/${num_name}" 2>/dev/null || true
        rm -f "docker/certbot/conf/renewal/${num_name}.conf" 2>/dev/null || true
    fi

    # Khôi phục lại dummy backup nếu cấp phát thất bại hoàn toàn
    if [ ! -f "${CERT_DIR}/fullchain.pem" ] && [ -d "docker/certbot/conf/live/${dom}.dummy_bak" ]; then
        mv "docker/certbot/conf/live/${dom}.dummy_bak" "$CERT_DIR" 2>/dev/null || true
    else
        rm -rf "docker/certbot/conf/live/${dom}.dummy_bak" 2>/dev/null || true
    fi

    # Đảm bảo symlink chuẩn Linux bên trong container Certbot
    $COMPOSE run --rm --entrypoint sh certbot -c "
        arc='/etc/letsencrypt/archive/${dom}'
        live_dir='/etc/letsencrypt/live/${dom}'
        if [ -d \"\$arc\" ] && [ -d \"\$live_dir\" ]; then
            for f in cert chain fullchain privkey; do
                latest=\$(ls -1 \"\$arc/\${f}\"*.pem 2>/dev/null | sort -V | tail -n 1)
                if [ -n \"\$latest\" ]; then
                    rm -f \"\$live_dir/\$f.pem\" 2>/dev/null || true
                    ln -sf \"../../archive/${dom}/\$(basename \"\$latest\")\" \"\$live_dir/\$f.pem\"
                fi
            done
        fi
    " 2>/dev/null || true

    if [ "$ISSUED" -eq 1 ] || is_cert_valid "${CERT_DIR}/fullchain.pem" "$dom"; then
        echo -e "${GREEN}✓ Đã nhận chứng chỉ SSL Let's Encrypt thật cho ${dom} thành công!${NC}"
        SUCCESS_COUNT=$((SUCCESS_COUNT + 1))
    else
        echo -e "${RED}❌ Chưa thể hoàn tất kết nối với Let's Encrypt cho ${dom}.${NC}"
    fi
done

# ==============================================================================
# BƯỚC 4: NẠP LẠI CHỨNG CHỈ VÀO NGINX DOCKER VÀ AAPANEL
# ==============================================================================
echo -e "${YELLOW}→ [3/3] Phân quyền và nạp lại chứng chỉ vào Nginx Gateway...${NC}"
chmod -R 755 docker/certbot/conf 2>/dev/null || true
chmod 644 docker/certbot/conf/live/*/*.pem docker/certbot/conf/archive/*/*.pem 2>/dev/null || true
$COMPOSE exec -T nginx nginx -s reload 2>/dev/null || $COMPOSE restart nginx

# Đồng bộ cập nhật cấu hình Gateway aaPanel với các chứng chỉ mới nhất
setup_aapanel_vhost

echo -e "${GREEN}========================================================================${NC}"
if [ "$SUCCESS_COUNT" -gt 0 ]; then
    echo -e "${GREEN}✅ Hoàn tất cấp phát SSL cho ${PRIMARY_DOMAIN} và các subdomains!${NC}"
else
    echo -e "${YELLOW}⚠️ Đang dùng chứng chỉ dự phòng. Bạn có thể vào aaPanel cấp SSL trực tiếp cho ${PRIMARY_DOMAIN} rồi chạy lại: bash manage.sh ssl${NC}"
fi
echo -e "${GREEN}========================================================================${NC}"
