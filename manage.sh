#!/usr/bin/env bash
# ==============================================================================
# Trình điều khiển nhanh MER CMS (Docker Compose 100%) - Tự động định vị Root Dir
# Hệ thống: Microservices Nuxt 3 Frontend + Headless Backend CMS (RESTful API)
# Domain: mercms.shop | Subdomains: admin, api, docs, affiliate, controller, phpmyadmin
# Độc lập hoàn toàn cổng mạng với WeConstruction trên cùng VPS
#
# Dùng:
#   bash manage.sh                     -> Mở Menu điều khiển phân nhóm trực quan
#   bash manage.sh deploy              -> Deploy toàn diện All-in-One
#   bash manage.sh update              -> Smart Update (Kéo Git & tự cập nhật Container có code đổi)
#   bash manage.sh update backend      -> Cập nhật riêng Backend
#   bash manage.sh update frontend     -> Cập nhật & Build riêng Frontend Nuxt 3
#   bash manage.sh update app          -> Cập nhật toàn bộ Nhóm 2 (Backend & Frontends)
#
# -- CHẠY DOCKER COMPOSE LOCALHOST / DEV STACK --
#   bash manage.sh local               -> Mở Menu điều khiển Localhost Dev Stack
#   bash manage.sh local up            -> Khởi chạy trọn gói Localhost
#   bash manage.sh local down          -> Dừng toàn bộ Localhost
#   bash manage.sh local restart       -> Khởi động lại toàn bộ Localhost
#   bash manage.sh urls                -> Xem toàn bộ cổng & link truy cập
#
# -- ĐIỀU KHIỂN THEO NHÓM DỊCH VỤ --
#   * NHÓM 1: HẠ TẦNG & BASE (Gần như không đổi, luôn chạy, bảo toàn dữ liệu):
#       mysql, redis, nginx, certbot, phpmyadmin, swagger
#     bash manage.sh infra [up|down|restart|status|logs]
#
#   * NHÓM 2: ỨNG DỤNG & CODE (Thay đổi thường xuyên theo commit):
#       backend, backend_cron, frontend, frontend_affiliate, frontend_controller
#     bash manage.sh app [up|down|restart|build|status|logs]
#
# -- ĐIỀU KHIỂN TỪNG DOCKER CONTAINER RIÊNG LẺ --
#   bash manage.sh up <tên_container>        -> Khởi chạy 1 container (vd: up backend, up mysql)
#   bash manage.sh restart <tên_container>   -> Restart 1 container
#   bash manage.sh stop <tên_container>      -> Dừng 1 container
#   bash manage.sh rebuild <tên_container>   -> Rebuild 1 container
#   bash manage.sh logs <tên_container>      -> Xem logs 1 container
#
# -- REBUILD SẠCH SẼ HOÀN TOÀN (BẢO TOÀN DỮ LIỆU DATA 100%) --
#   bash manage.sh rebuild-clean app   -> Rebuild sạch Nhóm 2 (App), MySQL/Redis chạy liên tục
#   bash manage.sh rebuild-clean all   -> Rebuild sạch toàn bộ (Bảo toàn 100% Volume mysql_data, redis_data)
#
# -- TIỆN ÍCH DỮ LIỆU & HỆ THỐNG --
#   bash manage.sh init-db             -> Khởi tạo & nạp DB 100% bằng Migrations & Seeders
#   bash manage.sh backup [all|backend]-> Sao lưu Database MySQL
#   bash manage.sh artisan [lệnh]      -> Chạy lệnh artisan trong backend
#   bash manage.sh composer i          -> Chạy composer install Backend trong Docker
#   bash manage.sh pnpm [lệnh]         -> Chạy pnpm Frontend trong Docker / Host
#   bash manage.sh migrate             -> Khởi tạo cấu trúc bảng Database
#   bash manage.sh db:seed             -> Nạp dữ liệu mẫu CMS & API Key
#   bash manage.sh ssl                 -> Khởi tạo & cấp phát chứng chỉ SSL Let's Encrypt cho mercms.shop
#   bash manage.sh renew-ssl           -> Gia hạn chứng chỉ SSL
#   bash manage.sh check-ssl           -> Kiểm tra thời hạn SSL
#   bash manage.sh git-push            -> Commit & push nhanh lên git develop
#   bash manage.sh git-pull            -> Kéo code mới nhất từ git develop
#   bash manage.sh smart-pull          -> Fetch & Pull develop -> Tự nhận diện code đổi -> Tự reload Docker
# ==============================================================================

set -e

resolve_target_dir() {
    local source="${BASH_SOURCE[0]}"
    while [ -h "$source" ]; do
        local dir="$(cd -P "$(dirname "$source")" >/dev/null 2>&1 && pwd)"
        source="$(readlink "$source")"
        [[ $source != /* ]] && source="$dir/$source"
    done
    local script_dir="$(cd -P "$(dirname "$source")" >/dev/null 2>&1 && pwd)"

    if [ -f "$script_dir/scripts/manage.sh" ]; then
        echo "$script_dir"
        return 0
    fi

    for candidate in "/www/wwwroot/MER" "/var/www/MER" "$PWD"; do
        if [ -n "$candidate" ] && [ -f "$candidate/scripts/manage.sh" ]; then
            echo "$candidate"
            return 0
        fi
    done

    echo "$script_dir"
}

PROJECT_DIR="$(resolve_target_dir)"

cd "$PROJECT_DIR" || exit 1
export PROJECT_DIR
export MER_ROOT_DIR="$PROJECT_DIR"

if [ "$(id -u 2>/dev/null)" = "0" ] && [ -d "/usr/local/bin" ]; then
    ln -sf "$PROJECT_DIR/manage.sh" /usr/local/bin/manage-mer 2>/dev/null || true
    ln -sf "$PROJECT_DIR/manage.sh" /usr/local/bin/mer 2>/dev/null || true
    if [ ! -f "/usr/local/bin/manage" ] && [ ! -L "/usr/local/bin/manage" ]; then
        ln -sf "$PROJECT_DIR/manage.sh" /usr/local/bin/manage 2>/dev/null || true
    fi
fi

exec bash "$PROJECT_DIR/scripts/manage.sh" "$@"

