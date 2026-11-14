#!/usr/bin/env bash
# ==============================================================================
# MODULE 08: MENUS & UI NAVIGATION (GIAO DIỆN MENU PHÂN NHÓM MER CMS)
# Thiết kế chuẩn UX WeConstruction - Điều hành trọn vẹn Docker Compose
# ==============================================================================

menu_all_in_one() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  🚀 TOÀN BỘ HỆ THỐNG ALL-IN-ONE (${DOMAIN:-mercms.shop})          ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🚀 Deploy Toàn Diện All-in-One (Infra + App + Init DB + Nginx)"
        echo -e " [2] 🔄 Cập nhật code thông minh (Smart Update - Chỉ chạy lại container đổi code)"
        echo -e " [3] ⚡ Cập nhật nhanh riêng Nhóm 2 (App: Backend & Frontends)"
        echo -e " [4] ▶️  Khởi động tất cả dịch vụ (docker compose up -d)"
        echo -e " [5] ⏹️  Dừng tất cả dịch vụ (docker compose down)"
        echo -e " [6] 🔁 Khởi động lại tất cả dịch vụ (docker compose restart)"
        echo -e " [7] 🔨 Rebuild SẠCH SẼ HOÀN TOÀN (BẢO TOÀN DỮ LIỆU DATA 100%)"
        echo -e " [8] 📊 Kiểm tra trạng thái toàn bộ (docker compose ps)"
        echo -e " [9] 📜 Xem logs tổng hợp hệ thống (docker compose logs -f)"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-9]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_deploy ;;
            2) do_smart_pull ;;
            3) do_update_app ;;
            4) do_up_all ;;
            5) do_down_all ;;
            6) do_restart_all ;;
            7) menu_rebuild_clean ;;
            8) do_status ;;
            9) do_logs_all ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_infra() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  🌐 NHÓM 1: HẠ TẦNG & BASE SERVICES (MYSQL, REDIS, NGINX, PHPMYADMIN, SSL)${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] ▶️  Khởi động Nhóm 1 (MySQL, Redis, Nginx, phpMyAdmin, Certbot, Swagger)"
        echo -e " [2] ⏹️  Dừng Nhóm 1 (Infra / Base)"
        echo -e " [3] 🔁 Khởi động lại Nhóm 1 (Infra / Base)"
        echo -e " [4] ⚡ Nạp lại cấu hình Nginx (Nginx Reload - 0s downtime)"
        echo -e " [5] 🔐 Cấp mới / Cài đặt chứng chỉ SSL Let's Encrypt"
        echo -e " [6] 🔄 Gia hạn chứng chỉ SSL ngay lập tức (Certbot renew)"
        echo -e " [7] 📜 Kiểm tra thời hạn chứng chỉ SSL hiện tại"
        echo -e " [8] 📊 Xem trạng thái Nhóm 1 (docker compose ps)"
        echo -e " [9] 📜 Xem logs Nhóm 1 (docker compose logs)"
        echo -e " [10] 🔓 Giải phóng cổng 80/443 nếu bị tiến trình host chiếm"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-10]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_infra_up ;;
            2) do_infra_down ;;
            3) do_infra_restart ;;
            4) do_nginx_reload ;;
            5) do_ssl_init ;;
            6) do_ssl_renew ;;
            7) do_ssl_check ;;
            8) do_infra_status ;;
            9) do_infra_logs ;;
            10) do_free_ports ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_single_service() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  🎯 ĐIỀU KHIỂN 1 DOCKER CONTAINER RIÊNG LẺ                             ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [Nhóm 1 - Infra/Base (Cố định)]:"
        echo -e "   1. mysql        2. redis        3. nginx        4. phpmyadmin   5. certbot   6. swagger"
        echo -e " [Nhóm 2 - Code/App (Động)]:"
        echo -e "   7. backend      8. backend_cron 9. frontend     10. frontend_affiliate  11. frontend_controller"
        echo -e " [Khác]:"
        echo -e "   12. Tự nhập tên container khác"
        echo -e "   0. Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn container [0-12]: " c_pick
        c_pick="${c_pick//$'\r'/}"
        c_pick="${c_pick// /}"
        local target_c=""
        case "$c_pick" in
            1) target_c="mysql" ;;
            2) target_c="redis" ;;
            3) target_c="nginx" ;;
            4) target_c="phpmyadmin" ;;
            5) target_c="certbot" ;;
            6) target_c="swagger" ;;
            7) target_c="backend" ;;
            8) target_c="backend_cron" ;;
            9) target_c="frontend" ;;
            10) target_c="frontend_affiliate" ;;
            11) target_c="frontend_controller" ;;
            12)
                read -rp "Nhập tên container: " target_c
                target_c="${target_c//$'\r'/}"
                target_c="${target_c// /}"
                ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}"; continue ;;
        esac

        if [ -n "$target_c" ]; then
            echo ""
            echo -e "Thao tác với container [${CYAN}$target_c${NC}]:"
            echo -e " [1] 🔁 Restart       [2] ▶️ Start/Up      [3] ⏹️ Stop"
            echo -e " [4] 🔨 Rebuild       [5] 📜 Xem logs      [0] Bỏ qua"
            read -rp "👉 Chọn thao tác [1-5]: " act_pick
            act_pick="${act_pick//$'\r'/}"
            act_pick="${act_pick// /}"
            case "$act_pick" in
                1) do_service_cmd "$target_c" "restart" ;;
                2) do_service_cmd "$target_c" "up" ;;
                3) do_service_cmd "$target_c" "stop" ;;
                4) do_service_cmd "$target_c" "build" ;;
                5) do_service_cmd "$target_c" "logs" ;;
                *) echo -e "${YELLOW}Bỏ qua.${NC}" ;;
            esac
        fi
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_rebuild_clean() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  🔨 REBUILD SẠCH SẼ HOÀN TOÀN (BẢO TOÀN DỮ LIỆU DATA 100%)              ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${GREEN}🔒 CAM KẾT: Named Volumes (mysql_data, redis_data) GIỮ NGUYÊN 100%!${NC}"
        echo -e " [1] ⚡ Rebuild sạch Nhóm 2 (App: Backend, Frontends) - MySQL/Redis không gián đoạn"
        echo -e " [2] 🚀 Rebuild sạch TOÀN BỘ hệ thống (All Containers & Build Cache - Không mất data)"
        echo -e " [0] ↩️  Hủy và quay lại menu"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn chế độ [0-2]: " rb_pick
        rb_pick="${rb_pick//$'\r'/}"
        rb_pick="${rb_pick// /}"
        case "$rb_pick" in
            1) do_rebuild_clean_app ;;
            2) do_rebuild_clean_all ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}"; continue ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
        return 0
    done
}

menu_backend() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  ⚡ NHÓM 2: BACKEND CMS & RESTFUL API                                  ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🔁 Khởi động lại riêng Backend & Cron"
        echo -e " [2] 🧹 Xóa sạch cache Backend (php artisan optimize:clear)"
        echo -e " [3] ⚡ Chạy lệnh Artisan tùy chọn (php artisan ...)"
        echo -e " [4] 🎼 Chạy Composer Install Backend trong Docker (composer i)"
        echo -e " [5] 🔄 Chạy Composer Update Backend trong Docker"
        echo -e " [6] 👑 Thiết Lập Chuẩn Backend CMS (Key -> Migrate -> Seed -> Publish Assets)"
        echo -e " [7] 📜 Xem logs Cron Jobs (backend_cron)"
        echo -e " [8] 🚨 Xem log lỗi mới nhất (Laravel logs & Docker)"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-8]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_service_restart "backend" && do_service_restart "backend_cron" ;;
            2) do_cache_clear ;;
            3) do_backend_artisan ;;
            4) do_composer_install ;;
            5) do_composer "update" ;;
            6) do_cms_standard_setup ;;
            7) do_service_logs "backend_cron" ;;
            8) do_show_errors ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_frontend() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  🎨 NHÓM 2: FRONTEND NUXT 3 WEB APPLICATIONS                            ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🏗️  Build lại Image & Khởi động Frontend mercms.shop"
        echo -e " [2] 🏗️  Build lại Image & Khởi động Frontend Affiliate (affiliate.mercms.shop)"
        echo -e " [3] 🏗️  Build lại Image & Khởi động Frontend Controller (controller.mercms.shop)"
        echo -e " [4] 🔁 Khởi động lại toàn bộ 3 Frontends"
        echo -e " [5] 📜 Xem logs thời gian thực Frontend chính"
        echo -e " [6] 📦 Cài đặt thư viện Frontend trên Host (pnpm install)"
        echo -e " [7] 💻 Chạy Nuxt Dev Server trên Host (pnpm dev)"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-7]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_update_frontend ;;
            2) do_update_frontend_affiliate ;;
            3) do_update_frontend_controller ;;
            4) do_service_restart frontend && do_service_restart frontend_affiliate && do_service_restart frontend_controller ;;
            5) do_service_logs frontend ;;
            6) do_pnpm install ;;
            7) do_pnpm dev ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_database() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  💾 NHÓM 5: CƠ SỞ DỮ LIỆU & SAO LƯU (MYSQL 8.0, REDIS 7)               ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🗄️  Kiểm tra kết nối Databases (MySQL 8.0 & Redis 7)"
        echo -e " [2] 📥 Nạp/Khởi tạo lại database mer_db (Migrate & Seeders 100%)"
        echo -e " [3] 💾 Sao lưu Database MySQL ra thư mục database/backups"
        echo -e " [4] 🔴 Kết nối Redis CLI"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-4]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_test_db ;;
            2) do_init_database ;;
            3) do_backup_database ;;
            4) $COMPOSE exec redis redis-cli ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_system() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  ⚙️  NHÓM 6: HỆ THỐNG, TỐI ƯU VPS & GIT                                  ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🧹 Dọn dẹp rác Docker & giải phóng bộ nhớ VPS (docker system prune)"
        echo -e " [2] 🛑 Tắt & Vô hiệu hóa triệt để aaPanel (Đảm bảo Docker độc quyền 100%)"
        echo -e " [3] 🔓 Giải phóng cổng 80 & 443 nếu bị tiến trình host chiếm"
        echo -e " [4] 📤 Git Commit & Push lên GitHub"
        echo -e " [5] 📥 Git Pull code mới nhất (${DEFAULT_BRANCH:-develop})"
        echo -e " [6] 🔄 Smart Git Pull & Auto Compose (Fetch + Pull -> Tự reload Docker)"
        echo -e " [7] 🔄 Đồng bộ biến môi trường (.env từ .env.example)"
        echo -e " [8] 🔀 Đồng bộ nhánh develop sang main (Giống 100%)"
        echo -e " [0] ↩️  Quay lại menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-8]: " sub
        sub="${sub//$'\r'/}"
        case "${sub// /}" in
            1) do_clean_docker ;;
            2) do_stop_aapanel ;;
            3) do_free_ports ;;
            4) do_git_push ;;
            5) do_git_pull ;;
            6) do_smart_pull ;;
            7) do_env_sync ;;
            8) do_sync_main ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

menu_local_dev() {
    while true; do
        echo ""
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e "${CYAN}  💻 ĐIỀU KHIỂN MÔI TRƯỜNG DEV LOCALHOST                                 ${NC}"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        echo -e " [1] 🚀 Khởi chạy Full Stack Localhost"
        echo -e " [2] ⏹️  Dừng Localhost"
        echo -e " [3] 🔁 Khởi động lại Localhost"
        echo -e " [4] ⚡ Chạy riêng Backend + MySQL + Redis"
        echo -e " [5] 🎨 Chạy riêng 3 Frontends Nuxt 3"
        echo -e " [6] 📖 Chạy riêng Swagger UI"
        echo -e " [7] 🌐 Xem danh sách URL Localhost & Ports"
        echo -e " [0] ↩️  Quay lại Menu chính"
        echo -e "${BLUE}------------------------------------------------------------------------${NC}"
        read -rp "👉 Chọn thao tác [0-7]: " dev_choice
        dev_choice="${dev_choice//$'\r'/}"
        dev_choice="${dev_choice// /}"

        case "$dev_choice" in
            1) do_local_up_all ;;
            2) do_local_stop_all ;;
            3) do_local_restart_all ;;
            4) do_local_up_backend ;;
            5) do_local_up_frontend ;;
            6) do_local_up_swagger ;;
            7) do_show_urls ;;
            0) return 0 ;;
            *) echo -e "${RED}Lựa chọn không hợp lệ!${NC}" ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để tiếp tục..." _d
    done
}

# MENU CHÍNH TỔNG HỢP - QUẢN LÝ DOCKER TOÀN DIỆN
show_menu() {
    set +e
    while true; do
        ensure_env
        echo ""
        echo -e "${BLUE}========================================================================${NC}"
        echo -e "${CYAN}    🚀 TRÌNH ĐIỀU KHIỂN HỆ THỐNG MER CMS (${DOMAIN:-mercms.shop})       ${NC}"
        echo -e "${BLUE}========================================================================${NC}"
        echo -e " [1] ⚡ NHÓM 2: Code & App (Backend CMS, Nuxt Frontends)"
        echo -e " [2] 🌐 NHÓM 1: Hạ Tầng Cố Định (MySQL, Redis, Nginx, phpMyAdmin, SSL)"
        echo -e " [3] 🎯 Điều Khiển 1 Container Riêng Lẻ (Start / Restart / Stop / Rebuild)"
        echo -e " [4] 🔄 Smart Git Pull & Auto Compose (Fetch + Pull develop -> Tự chạy lại Docker)"
        echo -e " [5] 🔨 Rebuild Sạch Sẽ (BẢO TOÀN 100% DỮ LIỆU MYSQL/REDIS - KHÔNG MẤT DATA)"
        echo -e " [6] 🚀 Toàn Bộ Hệ Thống All-in-One (Deploy, Start/Stop All, Logs)"
        echo -e " [7] 💾 Cơ Sở Dữ Liệu & Sao Lưu (MySQL 8.0, Redis 7, Backup, Init)"
        echo -e " [8] ⚙️  Hệ Thống, Tối Ưu VPS & Git (Dọn rác, Tắt aaPanel, Git Push/Pull)"
        echo -e " [9] 👑 Thiết Lập Chuẩn Backend CMS (Key, Migrate, Seed, Publish Assets)"
        echo -e " [10] 🔀 Đồng bộ nhánh develop sang main (Giống 100%)"
        echo -e " [11] 💻 LOCALHOST DEV STACK (Backend, Frontends, API, Swagger, phpMyAdmin)"
        echo -e " [12] ⚡ TỐI ƯU TỐC ĐỘ & CACHE (Xóa Cache, Warm-Up Toàn Bộ)"
        echo -e " [0] ❌ Thoát"
        echo -e "${BLUE}========================================================================${NC}"
        read -rp "👉 Chọn nhóm chức năng [0-12]: " group_choice
        group_choice="${group_choice//$'\r'/}"
        group_choice="${group_choice// /}"

        case "$group_choice" in
            1) menu_backend ;;
            2) menu_infra ;;
            3) menu_single_service ;;
            4) do_smart_pull ;;
            5) menu_rebuild_clean ;;
            6) menu_all_in_one ;;
            7) menu_database ;;
            8) menu_system ;;
            9) do_cms_standard_setup ;;
            10) do_sync_main ;;
            11|dev|local) menu_local_dev ;;
            12|cache|warm) menu_cache ;;
            0)
                echo -e "${GREEN}Tạm biệt!${NC}"
                exit 0
                ;;
            *)
                echo -e "${RED}Lựa chọn không hợp lệ! Vui lòng chọn số từ 0 đến 12.${NC}"
                sleep 1
                continue
                ;;
        esac
        echo ""
        read -rp "👉 Nhấn [Enter] để quay lại menu..." _d
    done
}

# Alias tương thích ngược
menu_main() {
    show_menu "$@"
}
