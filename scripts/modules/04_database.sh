#!/usr/bin/env bash
# ==============================================================================
# MODULE 04: DATABASE OPERATIONS (MER CMS)
# ==============================================================================

do_init_database() {
    ensure_env
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}📦 KHỞI TẠO CƠ SỞ DỮ LIỆU MER CMS (MIGRATIONS & SEEDERS 100%)           ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    
    echo -e "${YELLOW}1. Đồng bộ cấu hình & quyền thư mục Runtime...${NC}"
    $COMPOSE exec -T backend sh -c "chmod -R 777 storage bootstrap/cache" 2>/dev/null || true
    $COMPOSE exec -T backend sh -c 'grep -q "APP_KEY=base64:" .env || php artisan key:generate --force' 2>/dev/null || true
    $COMPOSE exec -T backend php artisan storage:link 2>/dev/null || true

    echo -e "${YELLOW}2. Thực thi Migrations tạo toàn bộ 165+ cấu trúc bảng...${NC}"
    $COMPOSE exec backend php artisan migrate --force

    echo -e "${YELLOW}3. Thực thi Seeders nạp dữ liệu chuẩn, tài khoản Admin & API Key...${NC}"
    $COMPOSE exec backend php artisan db:seed --force

    echo -e "${YELLOW}4. Xuất bản Assets Admin và xóa cache tối ưu...${NC}"
    $COMPOSE exec -T backend php artisan cms:publish:assets 2>/dev/null || true
    $COMPOSE exec -T backend php artisan optimize:clear 2>/dev/null || true

    echo -e "${GREEN}========================================================================${NC}"
    echo -e "${GREEN}✔ Cơ sở dữ liệu MER CMS đã sẵn sàng 100%!                                ${NC}"
    echo -e "${GREEN}👉 Đăng nhập: https://admin.mercms.shop (admin / MerCMS_2026!Sec...)     ${NC}"
    echo -e "${GREEN}========================================================================${NC}"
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

do_test_db() {
    ensure_env
    echo -e "${CYAN}======================================================${NC}"
    echo -e "${CYAN}🗄️  KIỂM TRA KẾT NỐI DATABASE MYSQL & REDIS (MER CMS)  ${NC}"
    echo -e "${CYAN}======================================================${NC}"
    echo -n "1. Ping MySQL Container: "
    if $COMPOSE exec -T mysql mysqladmin ping -h localhost -u root -p"${MYSQL_ROOT_PASSWORD:-mer_root_mysql_2026!}" --silent >/dev/null 2>&1; then
        echo -e "${GREEN}OK (Đang hoạt động)${NC}"
    else
        echo -e "${RED}FAILED (Không kết nối được)${NC}"
    fi

    echo -n "2. Ping Redis Container: "
    if $COMPOSE exec -T redis redis-cli ping 2>/dev/null | grep -q "PONG"; then
        echo -e "${GREEN}PONG (Đang hoạt động)${NC}"
    else
        echo -e "${RED}FAILED (Không kết nối được)${NC}"
    fi

    echo -n "3. Kiểm tra Database [${MYSQL_DATABASE:-mer_db}]: "
    local count
    count=$($COMPOSE exec -T mysql mysql -u root -p"${MYSQL_ROOT_PASSWORD:-mer_root_mysql_2026!}" -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = '${MYSQL_DATABASE:-mer_db}';" 2>/dev/null || echo "0")
    echo -e "${GREEN}${count} bảng tồn tại${NC}"
}

