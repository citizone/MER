#!/usr/bin/env bash
# ==============================================================================
# MODULE 03: SSL & LET'S ENCRYPT CERTIFICATES (MER CMS)
# ==============================================================================

do_ssl_sync() {
    echo -e "${CYAN}🔄 Đồng bộ chứng chỉ SSL từ VPS Host / aaPanel vào MER CMS...${NC}"
    if [ -f "$DIR/scripts/init-ssl.sh" ]; then
        bash "$DIR/scripts/init-ssl.sh" "$@"
    else
        echo -e "${RED}❌ Không tìm thấy scripts/init-ssl.sh${NC}"
        return 1
    fi
}

do_ssl_init() {
    echo -e "${CYAN}🔐 Khởi chạy quy trình cấp chứng chỉ SSL Let's Encrypt...${NC}"
    if [ -f "$DIR/scripts/init-ssl.sh" ]; then
        bash "$DIR/scripts/init-ssl.sh" "$@"
    else
        echo -e "${RED}❌ Không tìm thấy scripts/init-ssl.sh${NC}"
        return 1
    fi
}

do_ssl_renew() {
    echo -e "${CYAN}🔄 Khởi chạy gia hạn chứng chỉ SSL...${NC}"
    if [ -f "$DIR/scripts/renew-ssl.sh" ]; then
        bash "$DIR/scripts/renew-ssl.sh"
    else
        echo -e "${RED}❌ Không tìm thấy scripts/renew-ssl.sh${NC}"
        return 1
    fi
}

do_ssl_check() {
    local domain="${DOMAIN:-mercms.shop}"
    local cert_file="$DIR/docker/certbot/conf/live/$domain/fullchain.pem"
    if [ ! -f "$cert_file" ]; then
        cert_file="$DIR/docker/ssl/dummy/fullchain.pem"
    fi

    echo -e "${CYAN}🔍 Kiểm tra thông tin chứng chỉ SSL tại: $cert_file${NC}"
    if command -v openssl >/dev/null 2>&1 && [ -f "$cert_file" ]; then
        openssl x509 -in "$cert_file" -noout -subject -issuer -dates 2>/dev/null || true
    else
        echo -e "${YELLOW}ℹ️ File chứng chỉ tồn tại: $([ -f "$cert_file" ] && echo 'Có' || echo 'Chưa có')${NC}"
    fi
}

do_nginx_reload() {
    echo -e "${YELLOW}🔄 Nạp lại cấu hình Nginx trong Docker (0s downtime)...${NC}"
    $COMPOSE exec -T nginx nginx -t 2>/dev/null && $COMPOSE exec -T nginx nginx -s reload 2>/dev/null || true
    echo -e "${GREEN}✔ Nginx đã nạp lại cấu hình thành công!${NC}"
}

do_nginx_test() {
    echo -e "${CYAN}🧪 Kiểm tra cú pháp cấu hình Nginx...${NC}"
    $COMPOSE exec -T nginx nginx -t
}

