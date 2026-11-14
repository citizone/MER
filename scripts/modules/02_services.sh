#!/usr/bin/env bash
# ==============================================================================
# MODULE 02: SERVICES & DOCKER MANAGEMENT (MER CMS)
# ==============================================================================

do_up_all() {
    ensure_env
    echo -e "${GREEN}🚀 Đang khởi động toàn bộ hệ thống MER CMS...${NC}"
    $COMPOSE up -d
    echo -e "${GREEN}✔ Toàn bộ hệ thống MER CMS đã khởi chạy thành công!${NC}"
    do_status
}

do_down_all() {
    echo -e "${YELLOW}🛑 Đang dừng toàn bộ các container MER CMS...${NC}"
    $COMPOSE down
    echo -e "${GREEN}✔ Đã dừng toàn bộ dịch vụ an toàn!${NC}"
}

do_restart_all() {
    ensure_env
    echo -e "${YELLOW}🔄 Đang khởi động lại toàn bộ hệ thống MER CMS...${NC}"
    $COMPOSE restart
    echo -e "${GREEN}✔ Đã khởi động lại toàn bộ hệ thống!${NC}"
    do_status
}

do_rebuild_all() {
    ensure_env
    echo -e "${YELLOW}🔨 Đang rebuild lại toàn bộ container (Bảo toàn dữ liệu MySQL & Redis)...${NC}"
    $COMPOSE up -d --build
    echo -e "${GREEN}✔ Toàn bộ container đã được rebuild và kích hoạt!${NC}"
    do_status
}

do_status() {
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}📊 TRẠNG THÁI HỆ THỐNG DOCKER MER CMS (100% MICROSERVICES)             ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    $COMPOSE ps
}

do_logs_all() {
    $COMPOSE logs -f --tail=100
}

# --- NHÓM 1: INFRA ---
do_infra_up() {
    ensure_env
    echo -e "${GREEN}🚀 Khởi chạy Nhóm 1 (Infra: Nginx, MySQL, Redis, phpMyAdmin, Swagger, Certbot)...${NC}"
    $COMPOSE -f docker-compose.infra.yml up -d
    echo -e "${GREEN}✔ Hạ tầng Base đã hoạt động!${NC}"
}

do_infra_down() {
    echo -e "${YELLOW}🛑 Dừng Nhóm 1 (Infra)...${NC}"
    $COMPOSE -f docker-compose.infra.yml down
}

do_infra_restart() {
    echo -e "${YELLOW}🔄 Khởi động lại Nhóm 1 (Infra)...${NC}"
    $COMPOSE -f docker-compose.infra.yml restart
}

do_infra_status() {
    $COMPOSE -f docker-compose.infra.yml ps
}

do_infra_logs() {
    $COMPOSE -f docker-compose.infra.yml logs -f --tail=100
}

# --- NHÓM 2: APP ---
do_app_up() {
    ensure_env
    echo -e "${GREEN}🚀 Khởi chạy Nhóm 2 (App: Backend CMS & 3 Nuxt Frontends)...${NC}"
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml up -d
    echo -e "${GREEN}✔ Ứng dụng đã hoạt động!${NC}"
}

do_app_down() {
    echo -e "${YELLOW}🛑 Dừng Nhóm 2 (App)...${NC}"
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml down
}

do_app_restart() {
    echo -e "${YELLOW}🔄 Khởi động lại Nhóm 2 (App)...${NC}"
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml restart
}

do_app_build() {
    ensure_env
    echo -e "${YELLOW}🔨 Rebuild Nhóm 2 (Backend & Frontends)...${NC}"
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml up -d --build
}

do_app_status() {
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml ps
}

do_app_logs() {
    $COMPOSE -f docker-compose.backend.yml -f docker-compose.frontend.yml logs -f --tail=100
}

# --- TỪNG CONTAINER RIÊNG LẺ ---
do_service_up() {
    ensure_env
    echo -e "${GREEN}🚀 Khởi chạy service: $@...${NC}"
    $COMPOSE up -d "$@"
}

do_service_stop() {
    echo -e "${YELLOW}🛑 Dừng service: $@...${NC}"
    $COMPOSE stop "$@"
}

do_service_restart() {
    echo -e "${YELLOW}🔄 Khởi động lại service: $@...${NC}"
    $COMPOSE restart "$@"
}

do_service_rebuild() {
    ensure_env
    echo -e "${YELLOW}🔨 Rebuild service: $@...${NC}"
    $COMPOSE up -d --build --no-deps "$@"
}

do_service_logs() {
    $COMPOSE logs -f --tail=100 "$@"
}

do_service_cmd() {
    local svc="$1"
    local action="${2:-restart}"
    case "$action" in
        up|start) do_service_up "$svc" ;;
        stop|down) do_service_stop "$svc" ;;
        restart) do_service_restart "$svc" ;;
        rebuild|build) do_service_rebuild "$svc" ;;
        logs) do_service_logs "$svc" ;;
        *) $COMPOSE "$action" "$svc" ;;
    esac
}

# --- REBUILD CLEAN ---
do_rebuild_clean() {
    local target="${1:-}"
    if [ -z "$target" ]; then
        if type menu_rebuild_clean >/dev/null 2>&1; then
            menu_rebuild_clean
        else
            do_rebuild_clean_all
        fi
        return
    fi
    case "$target" in
        app) do_rebuild_clean_app ;;
        all|*) do_rebuild_clean_all ;;
    esac
}

do_rebuild_clean_app() {
    ensure_env
    echo -e "${YELLOW}🧹 Rebuild sạch Nhóm 2 (App) - MySQL & Redis tiếp tục chạy liên tục...${NC}"
    $COMPOSE stop backend backend_cron frontend frontend_affiliate frontend_controller 2>/dev/null || true
    $COMPOSE rm -f backend backend_cron frontend frontend_affiliate frontend_controller 2>/dev/null || true
    $COMPOSE build --no-cache backend backend_cron frontend frontend_affiliate frontend_controller
    $COMPOSE up -d backend backend_cron frontend frontend_affiliate frontend_controller
    echo -e "${GREEN}✔ Rebuild sạch ứng dụng thành công!${NC}"
}

do_rebuild_clean_all() {
    ensure_env
    echo -e "${YELLOW}🧹 Rebuild sạch toàn bộ (Bảo toàn 100% dữ liệu Volume MySQL & Redis)...${NC}"
    $COMPOSE down --remove-orphans
    $COMPOSE build --no-cache
    $COMPOSE up -d
    echo -e "${GREEN}✔ Hệ thống đã được Rebuild mới hoàn toàn!${NC}"
    do_status
}

# --- DEPLOY & SMART UPDATE ---
do_deploy() {
    ensure_env
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}🚀 BẮT ĐẦU QUY TRÌNH DEPLOY TOÀN DIỆN MER CMS                            ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    do_infra_up
    do_app_build
    echo -e "${YELLOW}⏳ Đang chờ Backend và Database khởi tạo cấu trúc...${NC}"
    sleep 5
    do_init_database
    do_nginx_reload
    echo -e "${GREEN}========================================================================${NC}"
    echo -e "${GREEN}✔ DEPLOY HOÀN TẤT 100%! TẤT CẢ DOMAINS VÀ SUBDOMAINS ĐÃ SẴN SÀNG!     ${NC}"
    echo -e "${GREEN}========================================================================${NC}"
    do_show_urls
}

do_smart_update() {
    do_smart_pull "$@"
}

do_update_backend() {
    ensure_env
    echo -e "${CYAN}🔄 Cập nhật riêng Backend Laravel CMS...${NC}"
    $COMPOSE up -d --build --no-deps backend backend_cron
    $COMPOSE exec -T backend sh -c "
        if [ ! -f /var/www/html/vendor/laravel/framework/src/Illuminate/Foundation/Application.php ]; then
            echo '→ Đang cài đặt Composer dependencies (vendor)...'
            cd /var/www/html && COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer install --no-interaction --prefer-dist --optimize-autoloader
        fi
    " 2>/dev/null || true
    echo -e "${GREEN}✔ Backend CMS đã cập nhật!${NC}"
}

do_update_frontend() {
    ensure_env
    echo -e "${CYAN}🔄 Cập nhật riêng Frontend Web (mercms.shop)...${NC}"
    $COMPOSE up -d --build --no-deps frontend
    echo -e "${GREEN}✔ Frontend mercms.shop đã cập nhật!${NC}"
}

do_update_frontend_affiliate() {
    ensure_env
    echo -e "${CYAN}🔄 Cập nhật riêng Affiliate Portal (affiliate.mercms.shop)...${NC}"
    $COMPOSE up -d --build --no-deps frontend_affiliate
    echo -e "${GREEN}✔ Affiliate Portal đã cập nhật!${NC}"
}

do_update_frontend_controller() {
    ensure_env
    echo -e "${CYAN}🔄 Cập nhật riêng Infrastructure Controller (controller.mercms.shop)...${NC}"
    $COMPOSE up -d --build --no-deps frontend_controller
    echo -e "${GREEN}✔ Infrastructure Controller đã cập nhật!${NC}"
}

do_update_app() {
    ensure_env
    echo -e "${CYAN}🔄 Cập nhật toàn bộ Nhóm 2 (Backend & 3 Frontends)...${NC}"
    $COMPOSE up -d --build --no-deps backend backend_cron frontend frontend_affiliate frontend_controller
    echo -e "${GREEN}✔ Toàn bộ App đã cập nhật!${NC}"
}

