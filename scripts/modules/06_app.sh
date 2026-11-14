#!/usr/bin/env bash
# ==============================================================================
# MODULE 06: APP & CLI UTILITIES (MER CMS)
# ==============================================================================

do_artisan() {
    ensure_env
    $COMPOSE exec -T backend php artisan "$@"
}

do_backend_artisan() {
    ensure_env
    echo -e "${CYAN}Chạy lệnh Artisan trên container backend:${NC}"
    read -rp "php artisan " artisan_cmd
    artisan_cmd="${artisan_cmd//$'\r'/}"
    if [ -n "$artisan_cmd" ]; then
        $COMPOSE exec backend php artisan $artisan_cmd
    fi
}

do_composer() {
    ensure_env
    $COMPOSE exec -T backend composer "$@"
}

do_composer_install() {
    ensure_env
    echo -e "${CYAN}🎼 Đang cài đặt toàn bộ Composer dependencies cho Backend Laravel...${NC}"
    $COMPOSE exec backend sh -c "cd /var/www/html && COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer install --no-interaction --prefer-dist --optimize-autoloader"
    $COMPOSE exec backend sh -c "cd /var/www/html && COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer dump-autoload --optimize"
    echo -e "${GREEN}✔ Đã hoàn tất cài đặt Composer dependencies!${NC}"
}

do_pnpm() {
    if command -v pnpm >/dev/null 2>&1; then
        (cd "$DIR/frontend" && pnpm "$@")
    else
        echo -e "${YELLOW}ℹ️ Chạy pnpm qua Docker Node container...${NC}"
        docker run --rm -v "$DIR/frontend:/app" -w /app node:22-alpine sh -c "corepack enable && pnpm $*"
    fi
}

do_key_generate() {
    ensure_env
    echo -e "${CYAN}🔑 Khởi tạo App Key mới cho Laravel CMS...${NC}"
    $COMPOSE exec -T backend php artisan key:generate --force
    echo -e "${GREEN}✔ Đã cập nhật APP_KEY bảo mật!${NC}"
}

do_cms_publish_assets() {
    ensure_env
    echo -e "${CYAN}🎨 Xuất bản (Publish) toàn bộ Assets Admin Panel...${NC}"
    $COMPOSE exec -T backend php artisan cms:publish:assets
    echo -e "${GREEN}✔ Đã xuất bản assets thành công!${NC}"
}

do_cms_standard_setup() {
    ensure_env
    echo -e "${CYAN}👑 Đang thiết lập chuẩn Backend CMS (Key -> Migrate -> Seed -> Publish Assets)...${NC}"
    do_key_generate || true
    do_migrate || true
    do_db_seed || true
    do_cms_publish_assets || true
    echo -e "${GREEN}✔ Đã hoàn tất quy trình thiết lập chuẩn CMS!${NC}"
}

do_cms_user_create() {
    ensure_env
    echo -e "${CYAN}👤 Tạo tài khoản quản trị viên Admin mới...${NC}"
    $COMPOSE exec backend php artisan cms:user:create "$@"
}

do_cms_password_change() {
    ensure_env
    echo -e "${CYAN}🔑 Đổi mật khẩu tài khoản quản trị viên Admin...${NC}"
    $COMPOSE exec backend php artisan cms:user:password:change "$@"
}

do_show_errors() {
    ensure_env
    echo -e "${RED}========================================================================${NC}"
    echo -e "${RED}🚨 DÒNG LOG LỖI MỚI NHẤT TỪ LARAVEL (storage/logs/)                       ${NC}"
    echo -e "${RED}========================================================================${NC}"
    $COMPOSE exec -T backend tail -n 100 storage/logs/laravel.log 2>/dev/null || true
    $COMPOSE exec -T backend sh -c 'tail -n 100 storage/logs/laravel-*.log 2>/dev/null' || true
    echo -e "${YELLOW}------------------------------------------------------------------------${NC}"
    echo -e "${YELLOW}🐳 30 DÒNG LOG CONTAINER GẦN NHẤT CỦA BACKEND                            ${NC}"
    echo -e "${YELLOW}------------------------------------------------------------------------${NC}"
    $COMPOSE logs --tail=30 backend 2>/dev/null || true
}

