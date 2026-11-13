#!/usr/bin/env bash
# ==============================================================================
# MODULE 08: INTERACTIVE TERMINAL MENUS (MER CMS)
# ==============================================================================

menu_main() {
    clear 2>/dev/null || true
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}🚀 TRÌNH ĐIỀU HÀNH DOCKER COMPOSE MER CMS (mercms.shop)                  ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    echo -e " 1) Khởi động toàn bộ (up)          11) Rebuild sạch ứng dụng (rebuild-clean)"
    echo -e " 2) Dừng toàn bộ (down)             12) Smart Update (Git Develop Pull)"
    echo -e " 3) Khởi động lại (restart)         13) Nạp lại cấu hình Nginx (0s downtime)"
    echo -e " 4) Kiểm tra trạng thái (ps)        14) Khởi tạo DB (Migrate & Seeders 100%)"
    echo -e " 5) Xem Logs toàn bộ (logs)         15) Sao lưu Database (Backup SQL)"
    echo -e " 6) Khởi chạy Nhóm 1 (Infra)        16) Cấp chứng chỉ SSL Let's Encrypt"
    echo -e " 7) Khởi chạy Nhóm 2 (App)          17) Gia hạn SSL (Renew Cert)"
    echo -e " 8) Rebuild Backend Laravel         18) Xem danh sách URLs & Ports"
    echo -e " 9) Rebuild Frontend mercms.shop    19) Xóa Cache toàn hệ thống"
    echo -e "10) Rebuild Affiliate & Controller   20) Menu Localhost Development"
    echo -e " 0) Thoát"
    echo -e "${CYAN}------------------------------------------------------------------------${NC}"
    read -rp "👉 Nhập lựa chọn [0-20]: " choice

    case "$choice" in
        1) do_up_all ;;
        2) do_down_all ;;
        3) do_restart_all ;;
        4) do_status ;;
        5) do_logs_all ;;
        6) do_infra_up ;;
        7) do_app_up ;;
        8) do_update_backend ;;
        9) do_update_frontend ;;
        10) do_update_frontend_affiliate && do_update_frontend_controller ;;
        11) do_rebuild_clean_app ;;
        12) do_smart_update ;;
        13) do_nginx_reload ;;
        14) do_init_database ;;
        15) do_backup_database ;;
        16) do_ssl_init ;;
        17) do_ssl_renew ;;
        18) do_show_urls ;;
        19) do_cache_clear ;;
        20) menu_local_dev ;;
        0) exit 0 ;;
        *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ; sleep 1 ; menu_main ;;
    esac
}

menu_local_dev() {
    clear 2>/dev/null || true
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}💻 ĐIỀU KHIỂN MÔI TRƯỜNG DEV LOCALHOST                                   ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    echo -e " 1) Khởi chạy Full Stack Localhost"
    echo -e " 2) Dừng Localhost"
    echo -e " 3) Khởi động lại Localhost"
    echo -e " 4) Chạy riêng Backend + MySQL + Redis"
    echo -e " 5) Chạy riêng 3 Frontends Nuxt 3"
    echo -e " 6) Chạy riêng Swagger UI"
    echo -e " 7) Xem danh sách URL Localhost"
    echo -e " 0) Quay lại Menu chính"
    echo -e "${CYAN}------------------------------------------------------------------------${NC}"
    read -rp "👉 Nhập lựa chọn [0-7]: " dev_choice

    case "$dev_choice" in
        1) do_local_up_all ;;
        2) do_local_stop_all ;;
        3) do_local_restart_all ;;
        4) do_local_up_backend ;;
        5) do_local_up_frontend ;;
        6) do_local_up_swagger ;;
        7) do_show_urls ;;
        0) menu_main ;;
        *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ; sleep 1 ; menu_local_dev ;;
    esac
}

