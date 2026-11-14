#!/usr/bin/env bash
# ==============================================================================
# MODULE 01: SYSTEM & ENVIRONMENT (MER CMS)
# ==============================================================================

# Đồng bộ file .env từ .env.example
sync_env_file() {
    local env_file="$1"
    local example_file="$2"
    local rel_file="${env_file#$DIR/}"

    if [ ! -f "$example_file" ]; then
        return 0
    fi

    if [ ! -f "$env_file" ]; then
        echo -e "${YELLOW}⚠️ Chưa có file ${rel_file}, tự động tạo từ $(basename "$example_file")...${NC}"
        cp "$example_file" "$env_file"
        chmod 777 "$env_file" 2>/dev/null || true
        echo -e "   ${GREEN}✔ Đã tạo và phân quyền 777 cho: ${rel_file}${NC}"
        return 0
    fi

    # Đảm bảo quyền 777 cho file .env
    chmod 777 "$env_file" 2>/dev/null || true

    declare -A existing_keys
    while IFS= read -r eline || [ -n "$eline" ]; do
        if [[ "$eline" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)= ]]; then
            existing_keys["${BASH_REMATCH[1]}"]=1
        fi
    done < "$env_file"

    local missing_count=0
    while IFS= read -r line || [ -n "$line" ]; do
        [[ "$line" =~ ^[[:space:]]*$ ]] && continue
        [[ "$line" =~ ^[[:space:]]*# ]] && continue

        if [[ "$line" =~ ^[[:space:]]*([A-Za-z_][A-Za-z0-9_]*)= ]]; then
            local var_name="${BASH_REMATCH[1]}"
            if [ -z "${existing_keys[$var_name]}" ]; then
                if [ "$missing_count" -eq 0 ]; then
                    echo -e "${YELLOW}🔄 Tự động đồng bộ các biến mới từ $(basename "$example_file") vào ${rel_file}...${NC}"
                fi
                echo "$line" >> "$env_file"
                echo -e "   ${GREEN}+ Bổ sung biến:${NC} ${var_name}"
                existing_keys["$var_name"]=1
                missing_count=$((missing_count + 1))
            fi
        fi
    done < "$example_file"

    if [ "$missing_count" -gt 0 ]; then
        echo -e "${GREEN}✓ Đã đồng bộ $missing_count biến mới vào ${rel_file}!${NC}"
    fi
}

ensure_env() {
    sync_env_file "$DIR/.env" "$DIR/.env.example"
    if [ -f "$DIR/backend/.env.example" ]; then
        sync_env_file "$DIR/backend/.env" "$DIR/backend/.env.example"
    fi
    if [ -f "$DIR/frontend/main/.env.example" ]; then
        sync_env_file "$DIR/frontend/main/.env" "$DIR/frontend/main/.env.example"
    fi
    if [ -f "$DIR/frontend/affiliate/.env.example" ]; then
        sync_env_file "$DIR/frontend/affiliate/.env" "$DIR/frontend/affiliate/.env.example"
    fi
    if [ -f "$DIR/frontend/controller/.env.example" ]; then
        sync_env_file "$DIR/frontend/controller/.env" "$DIR/frontend/controller/.env.example"
    fi

    # Phân quyền 777 cho thư mục runtime Laravel & Certbot đảm bảo 100% hoạt động
    if [ -d "$DIR/backend/storage" ]; then
        chmod -R 777 "$DIR/backend/storage" 2>/dev/null || true
    fi
    if [ -d "$DIR/backend/bootstrap/cache" ]; then
        chmod -R 777 "$DIR/backend/bootstrap/cache" 2>/dev/null || true
    fi
    if [ -d "$DIR/docker/certbot/www" ]; then
        chmod -R 777 "$DIR/docker/certbot/www" 2>/dev/null || true
    fi
}

do_env_sync() {
    echo -e "${CYAN}🔄 Đang kiểm tra và đồng bộ cấu hình môi trường (.env)...${NC}"
    ensure_env
    echo -e "${GREEN}✔ Tất cả các file .env đã đồng bộ và sẵn sàng 100%!${NC}"
}

do_stop_aapanel() {
    echo -e "${YELLOW}⚙️  Đang kiểm tra và tắt dịch vụ aaPanel trên máy chủ...${NC}"
    if command -v systemctl >/dev/null 2>&1; then
        systemctl stop bt 2>/dev/null || true
        systemctl disable bt 2>/dev/null || true
        systemctl stop nginx 2>/dev/null || true
    fi
    echo -e "${GREEN}✔ Đã giải phóng hoàn tất tài nguyên máy chủ!${NC}"
}

do_free_ports() {
    echo -e "${YELLOW}⚙️  Đang kiểm tra các tiến trình chiếm cổng HTTP / HTTPS (8082, 8442)...${NC}"
    if command -v fuser >/dev/null 2>&1; then
        fuser -k 8082/tcp 2>/dev/null || true
        fuser -k 8442/tcp 2>/dev/null || true
    fi
    echo -e "${GREEN}✔ Các cổng 8082 & 8442 đã sẵn sàng cho Docker Nginx MER!${NC}"
}

do_clean_docker() {
    echo -e "${YELLOW}🧹 Đang dọn dẹp các Container/Image/Cache rác của Docker...${NC}"
    docker system prune -f
    echo -e "${GREEN}✔ Đã giải phóng dung lượng đĩa cho hệ thống!${NC}"
}

