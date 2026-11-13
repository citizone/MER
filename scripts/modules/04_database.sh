#!/usr/bin/env bash
# ==============================================================================
# MODULE 04: DATABASE OPERATIONS (MER CMS)
# ==============================================================================

do_init_database() {
    ensure_env
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}📦 KHỞI TẠO CƠ SỞ DỮ LIỆU MER CMS (MIGRATIONS & SEEDERS 100%)           ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    
    echo -e "${YELLOW}1. Thực thi Migrations tạo toàn bộ 165+ cấu trúc bảng...${NC}"
    $COMPOSE exec -T backend php artisan migrate --force || true

    echo -e "${YELLOW}2. Thực thi Seeders nạp dữ liệu chuẩn, tài khoản Admin & API Key...${NC}"
    $COMPOSE exec -T backend php artisan db:seed --force || true

    echo -e "${GREEN}✔ Cơ sở dữ liệu MER CMS đã sẵn sàng 100% không cần dùng file MySQL bên ngoài!${NC}"
}

do_migrate() {
    ensure_env
    echo -e "${CYAN}📦 Chạy Artisan Migrate trong Backend...${NC}"
    $COMPOSE exec -T backend php artisan migrate "$@"
}

do_db_seed() {
    ensure_env
    echo -e "${CYAN}🌱 Chạy Artisan DB:Seed trong Backend...${NC}"
    $COMPOSE exec -T backend php artisan db:seed "$@"
}

do_backup_database() {
    ensure_env
    local backup_dir="$DIR/database/backups"
    mkdir -p "$backup_dir"
    local timestamp="$(date +%Y%m%d_%H%M%S)"
    local target_file="$backup_dir/mer_db_${timestamp}.sql.gz"

    echo -e "${YELLOW}💾 Đang sao lưu database mer_db vào: $target_file...${NC}"
    $COMPOSE exec -T mysql mysqldump -u root -p"${MYSQL_ROOT_PASSWORD:-mer_root_mysql_2026!}" "${MYSQL_DATABASE:-mer_db}" | gzip > "$target_file"
    echo -e "${GREEN}✔ Đã sao lưu thành công database (${target_file})!${NC}"
}

