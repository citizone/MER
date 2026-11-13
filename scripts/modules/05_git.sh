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

do_git_pull() {
    echo -e "${CYAN}📥 Đang kéo code mới nhất từ origin/${DEFAULT_BRANCH}...${NC}"
    git pull origin "$DEFAULT_BRANCH"
    echo -e "${GREEN}✔ Đã cập nhật code từ nhánh ${DEFAULT_BRANCH}!${NC}"
}

do_smart_pull() {
    echo -e "${CYAN}🔍 Kiểm tra cập nhật từ origin/${DEFAULT_BRANCH}...${NC}"
    git fetch origin "$DEFAULT_BRANCH"
    local local_hash=$(git rev-parse HEAD)
    local remote_hash=$(git rev-parse "origin/$DEFAULT_BRANCH")

    if [ "$local_hash" = "$remote_hash" ]; then
        echo -e "${GREEN}✔ Mã nguồn đã ở phiên bản mới nhất!${NC}"
        return 0
    fi

    echo -e "${YELLOW}🔄 Phát hiện commit mới. Đang pull...${NC}"
    git pull origin "$DEFAULT_BRANCH"

    # Kiểm tra xem code đổi thuộc phần nào
    local diff_files=$(git diff --name-only "$local_hash" "$remote_hash")
    echo "$diff_files" | grep -q "^backend/" && do_update_backend
    echo "$diff_files" | grep -q "^frontend/" && do_update_frontend
    echo "$diff_files" | grep -q "^docker/" && do_nginx_reload

    echo -e "${GREEN}✔ Smart pull hoàn tất và hệ thống đã cập nhật!${NC}"
}

do_sync_main() {
    echo -e "${CYAN}🔄 Đồng bộ 100% từ develop sang main...${NC}"
    git checkout main
    git merge develop
    git push origin main
    git checkout develop
    echo -e "${GREEN}✔ Đồng bộ sang main hoàn tất! Đã quay về develop.${NC}"
}

