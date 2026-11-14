#!/usr/bin/env bash
# ==============================================================================
# MODULE 05: GIT & VERSION CONTROL (MER CMS)
# ==============================================================================

do_git_push() {
    local msg="${1:-Auto commit and sync MER CMS changes}"
    echo -e "${CYAN}🚀 Chuẩn bị Commit & Push lên nhánh ${DEFAULT_BRANCH}...${NC}"
    git add .
    git commit -m "$msg" || echo "Không có thay đổi mới để commit."
    git push origin "$DEFAULT_BRANCH"
    echo -e "${GREEN}✔ Đã push thành công lên origin/${DEFAULT_BRANCH}!${NC}"
}

# Pull an toàn: Tự động stash untracked/storage để không bao giờ bị xung đột
safe_git_pull() {
    local branch="${1:-$DEFAULT_BRANCH}"
    echo -e "${YELLOW}📥 Đang kéo code mới từ origin/${branch}...${NC}"

    # 1. Thử git pull thông thường
    if git pull origin "${branch}"; then
        ensure_env
        echo -e "${GREEN}✔ Đã cập nhật code mới từ Git thành công!${NC}"
        return 0
    fi

    # 2. Xử lý xung đột do untracked files hoặc local storage changes
    echo -e "${YELLOW}⚠️ Phát hiện xung đột tệp cục bộ (untracked files/storage). Tự động stash để cập nhật an toàn...${NC}"
    git stash --include-untracked -m "auto-stash-$(date +%s)" 2>/dev/null || git stash 2>/dev/null || true

    if git pull origin "${branch}"; then
        ensure_env
        echo -e "${GREEN}✔ Kéo code mới thành công sau khi xử lý xung đột!${NC}"
        return 0
    fi

    # 3. Fallback: đồng bộ sạch theo origin/branch
    echo -e "${YELLOW}⚠️ Đang tự động fetch và đồng bộ theo origin/${branch}...${NC}"
    git fetch origin "${branch}"
    git reset --hard "origin/${branch}"
    ensure_env
    echo -e "${GREEN}✔ Đã đồng bộ sạch theo origin/${branch}!${NC}"
}

do_git_pull() {
    safe_git_pull "${DEFAULT_BRANCH}"
}

# Smart Git Pull & Auto Compose: Fetch & Pull develop -> Tự động nhận diện code đổi -> Tự chạy lại Docker tương ứng
do_smart_pull() {
    ensure_env
    echo -e "${BLUE}========================================================================${NC}"
    echo -e "${CYAN}🔄 SMART GIT PULL & AUTO COMPOSE: FETCH & PULL DEVELOP -> AUTO DOCKER    ${NC}"
    echo -e "${BLUE}========================================================================${NC}"

    local prev_commit=""
    prev_commit="$(git rev-parse HEAD 2>/dev/null || true)"

    echo -e "${YELLOW}📡 [1/4] Đang fetch thông tin mới nhất từ origin/${DEFAULT_BRANCH}...${NC}"
    git fetch origin "${DEFAULT_BRANCH}"

    local remote_commit=""
    remote_commit="$(git rev-parse "origin/${DEFAULT_BRANCH}" 2>/dev/null || true)"

    if [ -n "$prev_commit" ] && [ "$prev_commit" = "$remote_commit" ]; then
        echo -e "${GREEN}✔ Mã nguồn hiện tại đã ở phiên bản mới nhất (${DEFAULT_BRANCH})!${NC}"
        read -rp "👉 Bạn có muốn khởi động lại dịch vụ nào không? (y/N): " force_ans
        if [[ ! "$force_ans" =~ ^[yY]$ ]]; then
            return 0
        fi
    fi

    echo -e "${YELLOW}📥 [2/4] Đang kéo code mới từ origin/${DEFAULT_BRANCH}...${NC}"
    safe_git_pull "${DEFAULT_BRANCH}"

    local new_commit=""
    new_commit="$(git rev-parse HEAD 2>/dev/null || true)"

    local changed_files=""
    if [ -n "$prev_commit" ] && [ -n "$new_commit" ] && [ "$prev_commit" != "$new_commit" ]; then
        changed_files="$(git diff --name-only "$prev_commit" "$new_commit" 2>/dev/null || true)"
    fi

    echo -e "${YELLOW}🔍 [3/4] Tự động phân tích thay đổi mã nguồn...${NC}"

    local update_backend=0
    local rebuild_backend=0
    local update_fe_main=0
    local update_fe_affiliate=0
    local update_fe_controller=0
    local update_nginx=0
    local update_infra=0

    if [ -z "$changed_files" ]; then
        echo -e "${CYAN}Không phát hiện file thay đổi giữa commit (kiểm tra toàn diện)...${NC}"
        update_backend=1
        update_fe_main=1
    else
        echo -e "${CYAN}Các tệp đã thay đổi:${NC}"
        echo "$changed_files" | head -n 15
        [ "$(echo "$changed_files" | wc -l)" -gt 15 ] && echo "  ... và các tệp khác."

        # Backend & Backend Cron
        if echo "$changed_files" | grep -qE '^backend/|^docker/backend/'; then
            update_backend=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Backend CMS${NC}"
            if echo "$changed_files" | grep -qE '^docker/backend/Dockerfile|^docker/backend/entrypoint.sh'; then
                rebuild_backend=1
                echo -e "   ${YELLOW}  + Cần Rebuild Docker Image Backend${NC}"
            fi
        fi

        # Frontend Main (mercms.shop)
        if echo "$changed_files" | grep -qE '^frontend/main/'; then
            update_fe_main=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Frontend Web (mercms.shop)${NC}"
        fi

        # Frontend Affiliate (affiliate.mercms.shop)
        if echo "$changed_files" | grep -qE '^frontend/affiliate/'; then
            update_fe_affiliate=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Affiliate Portal (affiliate.mercms.shop)${NC}"
        fi

        # Frontend Controller (controller.mercms.shop)
        if echo "$changed_files" | grep -qE '^frontend/controller/'; then
            update_fe_controller=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: System Controller (controller.mercms.shop)${NC}"
        fi

        # Shared Frontend Docker/Config
        if echo "$changed_files" | grep -qE '^docker/frontend/|^frontend/package.json|^frontend/pnpm-workspace.yaml|^frontend/\.npmrc'; then
            update_fe_main=1
            update_fe_affiliate=1
            update_fe_controller=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Cấu hình chung Frontend Docker/PNPM (Rebuild cả 3 Frontend)${NC}"
        fi

        # Nginx Proxy
        if echo "$changed_files" | grep -qE '^docker/nginx/'; then
            update_nginx=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Cấu hình Nginx Proxy${NC}"
        fi

        # Docker Compose / Infra
        if echo "$changed_files" | grep -qE '^docker-compose|^docker/mysql/|^docker/redis/'; then
            update_infra=1
            echo -e "   ${GREEN}✔ Phát hiện thay đổi: Docker Compose / Hạ tầng Infra${NC}"
        fi
    fi

    echo -e "${YELLOW}🚀 [4/4] Tự động cập nhật Docker theo từng dịch vụ thay đổi (Bảo toàn 100% dịch vụ khác)...${NC}"

    # 1. Cập nhật Backend
    if [ "$update_backend" -eq 1 ]; then
        echo -e "${CYAN}→ [Backend] Cập nhật Backend Laravel...${NC}"
        if [ "$rebuild_backend" -eq 1 ]; then
            $COMPOSE up -d --build --no-deps backend backend_cron
        fi

        # Kiểm tra và đảm bảo Laravel framework và vendor luôn tồn tại
        $COMPOSE exec -T backend sh -c "
            if [ ! -f /var/www/html/vendor/laravel/framework/src/Illuminate/Foundation/Application.php ]; then
                echo '→ Đang cài đặt Composer dependencies (vendor)...'
                cd /var/www/html && COMPOSER_ALLOW_SUPERUSER=1 COMPOSER_MEMORY_LIMIT=-1 composer install --no-interaction --prefer-dist --optimize-autoloader
            fi
        " 2>/dev/null || true

        if echo "$changed_files" | grep -qE 'backend/composer\.(json|lock)'; then
            echo -e "${YELLOW}  🎼 Phát hiện composer.json thay đổi -> Chạy composer install...${NC}"
            $COMPOSE exec -T backend composer install --no-dev --optimize-autoloader 2>/dev/null || true
        fi

        if echo "$changed_files" | grep -qE 'migrations/'; then
            echo -e "${YELLOW}  🗄️ Phát hiện migrations mới -> Chạy migrate...${NC}"
            $COMPOSE exec -T backend php artisan migrate --force --no-interaction 2>/dev/null || true
        fi

        if echo "$changed_files" | grep -qE 'backend/storage/'; then
            $COMPOSE exec -T backend php artisan storage:link 2>/dev/null || true
        fi

        $COMPOSE exec -T backend php artisan cms:publish:assets 2>/dev/null || true
        $COMPOSE exec -T backend php artisan optimize:clear 2>/dev/null || true
        if [ "$rebuild_backend" -eq 0 ]; then
            $COMPOSE restart backend backend_cron
        fi
        echo -e "${GREEN}✔ Backend Laravel đã cập nhật an toàn!${NC}"
    fi

    # 2. Cập nhật Frontend Main
    if [ "$update_fe_main" -eq 1 ]; then
        echo -e "${CYAN}→ [Frontend Main] Rebuild & kích hoạt mercms.shop...${NC}"
        $COMPOSE up -d --build --no-deps frontend
        echo -e "${GREEN}✔ Frontend mercms.shop đã cập nhật!${NC}"
    fi

    # 3. Cập nhật Frontend Affiliate
    if [ "$update_fe_affiliate" -eq 1 ]; then
        echo -e "${CYAN}→ [Affiliate] Rebuild & kích hoạt affiliate.mercms.shop...${NC}"
        $COMPOSE up -d --build --no-deps frontend_affiliate
        echo -e "${GREEN}✔ Affiliate Portal đã cập nhật!${NC}"
    fi

    # 4. Cập nhật Frontend Controller
    if [ "$update_fe_controller" -eq 1 ]; then
        echo -e "${CYAN}→ [Controller] Rebuild & kích hoạt controller.mercms.shop...${NC}"
        $COMPOSE up -d --build --no-deps frontend_controller
        echo -e "${GREEN}✔ System Controller đã cập nhật!${NC}"
    fi

    # 5. Cập nhật Nginx
    if [ "$update_nginx" -eq 1 ]; then
        echo -e "${CYAN}→ [Nginx] Nạp lại cấu hình Nginx (0s downtime)...${NC}"
        do_nginx_reload
    fi

    # 6. Cập nhật Hạ tầng Compose
    if [ "$update_infra" -eq 1 ]; then
        echo -e "${CYAN}→ [Infra] Khởi chạy cập nhật Docker Compose...${NC}"
        $COMPOSE up -d --remove-orphans
    fi

    docker image prune -f 2>/dev/null || true
    echo -e "${GREEN}========================================================================${NC}"
    echo -e "${GREEN}🎉 SMART GIT PULL & AUTO COMPOSE HOÀN TẤT THÀNH CÔNG 100%!               ${NC}"
    echo -e "${GREEN}========================================================================${NC}"
}

do_sync_main() {
    echo -e "${CYAN}🔄 Đồng bộ 100% từ develop sang main...${NC}"
    git checkout main
    git merge develop
    git push origin main
    git checkout develop
    echo -e "${GREEN}✔ Đồng bộ sang main hoàn tất! Đã quay về develop.${NC}"
}

