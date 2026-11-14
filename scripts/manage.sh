#!/usr/bin/env bash
# ==============================================================================
# BỘ ĐIỀU KHIỂN QUẢN TRỊ DOCKER & HỆ THỐNG TOÀN DIỆN CHO MER CMS
# Website: mercms.shop | Admin: admin.mercms.shop | API: api.mercms.shop
# Docs: docs.mercms.shop | Affiliate: affiliate.mercms.shop | Controller: controller.mercms.shop
# phpMyAdmin: phpmyadmin.mercms.shop
# Kiến trúc: Nuxt 3 Micro-Frontends + Headless Backend CMS (RESTful API)
# ==============================================================================

set -e

# Tự động định vị thư mục gốc dự án
resolve_root_dir() {
    local source="${BASH_SOURCE[0]}"
    while [ -h "$source" ]; do
        local d="$(cd -P "$(dirname "$source")" >/dev/null 2>&1 && pwd)"
        source="$(readlink "$source")"
        [[ $source != /* ]] && source="$d/$source"
    done
    local sdir="$(cd -P "$(dirname "$source")/.." >/dev/null 2>&1 && pwd)"
    if [ -f "$sdir/docker-compose.yml" ] || [ -f "$sdir/docker-compose.infra.yml" ]; then
        echo "$sdir"
        return 0
    fi
    for cand in "${PROJECT_DIR:-}" "${MER_ROOT_DIR:-}" "/www/wwwroot/MER" "/var/www/MER" "$PWD"; do
        if [ -n "$cand" ] && { [ -f "$cand/docker-compose.yml" ] || [ -f "$cand/docker-compose.infra.yml" ]; }; then
            echo "$cand"
            return 0
        fi
    done
    echo "$sdir"
}

DIR="$(resolve_root_dir)"
cd "$DIR" || exit 1
export DIR
export PROJECT_DIR="$DIR"
export MER_ROOT_DIR="$DIR"

# Màu sắc hiển thị
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

DEFAULT_BRANCH="develop"

# ==============================================================================
# ĐỊNH NGHĨA CÁC NHÓM DỊCH VỤ DOCKER COMPOSE
# ==============================================================================
INFRA_SERVICES="mysql redis nginx certbot phpmyadmin swagger"
BACKEND_SERVICES="backend backend_cron"
FRONTEND_SERVICES="frontend frontend_affiliate frontend_controller"
APP_SERVICES="$BACKEND_SERVICES $FRONTEND_SERVICES"
ALL_SERVICES="$INFRA_SERVICES $APP_SERVICES"

# Kiểm tra Docker Compose Command
get_compose_cmd() {
    if docker compose version >/dev/null 2>&1; then
        echo "docker compose"
    elif command -v docker-compose >/dev/null 2>&1; then
        echo "docker-compose"
    else
        echo -e "${RED}❌ Không tìm thấy Docker Compose trên máy.${NC}" >&2
        exit 1
    fi
}

COMPOSE="$(get_compose_cmd)"

# ==============================================================================
# TỰ ĐỘNG NẠP CÁC MODULE CHỨC NĂNG
# ==============================================================================
MODULES_DIR="$DIR/scripts/modules"
if [ -d "$MODULES_DIR" ]; then
    for module_file in "$MODULES_DIR"/[0-9]*.sh; do
        if [ -f "$module_file" ]; then
            # shellcheck source=/dev/null
            source "$module_file"
        fi
    done
fi

# ==============================================================================
# ĐIỀU HƯỚNG DÒNG LỆNH (CLI ROUTING)
# ==============================================================================
case "${1:-}" in
    local|localhost|dev)
        shift
        case "${1:-}" in
            up|start) do_local_up_all ;;
            down|stop) do_local_stop_all ;;
            restart) do_local_restart_all ;;
            backend) do_local_up_backend ;;
            frontend) do_local_up_frontend ;;
            swagger) do_local_up_swagger ;;
            status|ps) do_status ;;
            urls|link|links) do_show_urls ;;
            *) menu_local_dev ;;
        esac
        ;;

    deploy)
        do_deploy
        ;;

    update)
        shift
        case "${1:-}" in
            backend) do_update_backend ;;
            frontend|web) do_update_frontend ;;
            affiliate) do_update_frontend_affiliate ;;
            controller) do_update_frontend_controller ;;
            app) do_update_app ;;
            *) do_smart_update ;;
        esac
        ;;

    infra)
        shift
        case "${1:-}" in
            up|start) do_infra_up ;;
            down|stop) do_infra_down ;;
            restart) do_infra_restart ;;
            status|ps) do_infra_status ;;
            logs) do_infra_logs ;;
            *) do_infra_status ;;
        esac
        ;;

    app)
        shift
        case "${1:-}" in
            up|start) do_app_up ;;
            down|stop) do_app_down ;;
            restart) do_app_restart ;;
            build) do_app_build ;;
            status|ps) do_app_status ;;
            logs) do_app_logs ;;
            *) do_app_status ;;
        esac
        ;;

    up|start)
        shift
        if [ -n "${1:-}" ]; then
            do_service_up "$@"
        else
            do_up_all
        fi
        ;;

    down|stop)
        shift
        if [ -n "${1:-}" ]; then
            do_service_stop "$@"
        else
            do_down_all
        fi
        ;;

    restart)
        shift
        if [ -n "${1:-}" ]; then
            do_service_restart "$@"
        else
            do_restart_all
        fi
        ;;

    rebuild)
        shift
        if [ -n "${1:-}" ]; then
            do_service_rebuild "$@"
        else
            do_rebuild_all
        fi
        ;;

    rebuild-clean)
        shift
        case "${1:-}" in
            app) do_rebuild_clean_app ;;
            all) do_rebuild_clean_all ;;
            *) do_rebuild_clean_app ;;
        esac
        ;;

    logs)
        shift
        if [ -n "${1:-}" ]; then
            do_service_logs "$@"
        else
            do_logs_all
        fi
        ;;

    ps|status)
        do_status
        ;;

    urls|link|links|port|ports)
        do_show_urls
        ;;

    backend)
        shift
        sub="${1:-restart}"
        case "$sub" in
            clear|cache) do_cache_clear ;;
            logs|log) $COMPOSE logs -f --tail=100 backend ;;
            bash|sh|shell) $COMPOSE exec backend sh ;;
            artisan) shift; do_artisan "$@" ;;
            rebuild|build) do_service_rebuild backend backend_cron ;;
            restart|"") do_service_restart backend backend_cron ;;
            *) do_service_restart backend backend_cron ;;
        esac
        ;;

    frontend|web)
        shift
        sub="${1:-restart}"
        case "$sub" in
            build) do_service_rebuild frontend ;;
            logs|log) $COMPOSE logs -f --tail=100 frontend ;;
            restart|"") do_service_restart frontend ;;
            *) $COMPOSE exec frontend "$@" ;;
        esac
        ;;

    affiliate)
        shift
        sub="${1:-restart}"
        case "$sub" in
            build) do_service_rebuild frontend_affiliate ;;
            logs|log) $COMPOSE logs -f --tail=100 frontend_affiliate ;;
            restart|"") do_service_restart frontend_affiliate ;;
            *) $COMPOSE exec frontend_affiliate "$@" ;;
        esac
        ;;

    controller)
        shift
        sub="${1:-restart}"
        case "$sub" in
            build) do_service_rebuild frontend_controller ;;
            logs|log) $COMPOSE logs -f --tail=100 frontend_controller ;;
            restart|"") do_service_restart frontend_controller ;;
            *) $COMPOSE exec frontend_controller "$@" ;;
        esac
        ;;

    redis|redis-cli)
        shift
        $COMPOSE exec redis redis-cli "$@"
        ;;

    db|test-db)
        do_test_db
        ;;

    errors|error|logs-error|err)
        shift
        do_show_errors "$@"
        ;;

    clean|prune)
        do_clean_docker
        ;;

    nginx)
        shift
        case "${1:-}" in
            reload) do_nginx_reload ;;
            test) do_nginx_test ;;
            logs) do_service_logs nginx ;;
            *) do_nginx_reload ;;
        esac
        ;;

    ssl|ssl-init|ssl-sync)
        shift
        do_ssl_init "$@"
        ;;

    renew-ssl)
        do_ssl_renew
        ;;

    check-ssl)
        do_ssl_check
        ;;

    init-db|import-db)
        do_init_database
        ;;

    backup)
        shift
        do_backup_database "$@"
        ;;

    stop-aapanel)
        do_stop_aapanel
        ;;

    free-ports)
        do_free_ports
        ;;

    artisan)
        shift
        do_artisan "$@"
        ;;

    composer)
        shift
        if [ "${1:-}" = "install" ]; then
            do_composer_install
        else
            do_composer "$@"
        fi
        ;;

    composer-install|install-composer)
        do_composer_install
        ;;

    pnpm)
        shift
        do_pnpm "$@"
        ;;

    migrate)
        shift
        do_migrate "$@"
        ;;

    db:seed)
        shift
        do_db_seed "$@"
        ;;

    key:generate)
        do_key_generate
        ;;

    cms:publish:assets)
        do_cms_publish_assets
        ;;

    cms:user:create|user:create|create-user)
        shift
        do_cms_user_create "$@"
        ;;

    user:password|change-password|reset-password)
        shift
        do_cms_password_change "$@"
        ;;

    clear-cache|cache:clear|cache-clear|purge-cache)
        do_cache_clear
        ;;

    cache)
        shift
        case "${1:-}" in
            warm|warmup) do_cache_warm ;;
            clear|purge) do_cache_clear ;;
            refresh) do_cache_refresh ;;
            *) menu_cache ;;
        esac
        ;;

    env-sync)
        do_env_sync
        ;;

    git-push)
        shift
        do_git_push "$@"
        ;;

    git-pull)
        shift
        do_git_pull "$@"
        ;;

    smart-pull|smart-update|git-smart)
        do_smart_pull
        ;;

    sync-main)
        do_sync_main
        ;;

    "")
        menu_main
        ;;

    *)
        # Passthrough trực tiếp qua Docker Compose chuẩn
        $COMPOSE "$@"
        ;;
esac

