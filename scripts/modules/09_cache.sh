#!/usr/bin/env bash
# ==============================================================================
# MODULE 09: CACHE MANAGEMENT & PERFORMANCE (MER CMS)
# ==============================================================================

do_cache_clear() {
    ensure_env
    echo -e "${YELLOW}🧹 Đang xóa sạch cache toàn hệ thống...${NC}"

    echo -e "   → Xóa cache Laravel Backend..."
    $COMPOSE exec -T backend rm -f bootstrap/cache/config.php bootstrap/cache/routes-v7.php bootstrap/cache/services.php bootstrap/cache/packages.php 2>/dev/null || true
    $COMPOSE exec -T backend php artisan optimize:clear 2>/dev/null || true

    echo -e "   → Xóa cache Redis..."
    $COMPOSE exec -T redis redis-cli FLUSHALL 2>/dev/null || true

    echo -e "   → Nạp lại cấu hình Nginx..."
    do_nginx_reload

    echo -e "${GREEN}✔ Đã dọn dẹp sạch sẽ 100% cache hệ thống!${NC}"
}

do_cache_warm() {
    ensure_env
    echo -e "${CYAN}🔥 Đang làm ấm cache (Warm-up) các endpoints quan trọng...${NC}"
    local p_dom="${DOMAIN:-mercms.shop}"
    local urls=(
        "https://${p_dom}/"
        "https://${p_dom}/services"
        "https://${p_dom}/blog"
        "https://api.${p_dom}/api/v1/posts"
        "https://api.${p_dom}/api/v1/settings"
    )

    for u in "${urls[@]}"; do
        curl -s -k -o /dev/null -w "%{http_code} %{time_total}s -> $u\n" "$u" || true
    done
    echo -e "${GREEN}✔ Hoàn tất warm-up cache!${NC}"
}

do_cache_refresh() {
    do_cache_clear
    do_cache_warm
}

menu_cache() {
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}⚡ QUẢN TRỊ CACHE & TỐI ƯU TỐC ĐỘ MER CMS                               ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    echo -e " 1) Xóa sạch cache (Frontend, Backend, Redis, Nginx)"
    echo -e " 2) Làm ấm trước cache (Warm-up)"
    echo -e " 3) Quy trình trọn gói (Clear -> Warm)"
    echo -e " 0) Quay lại"
    read -rp "👉 Chọn [0-3]: " cc
    case "$cc" in
        1) do_cache_clear ;;
        2) do_cache_warm ;;
        3) do_cache_refresh ;;
        0) return 0 ;;
    esac
}

