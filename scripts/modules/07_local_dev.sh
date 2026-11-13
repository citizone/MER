#!/usr/bin/env bash
# ==============================================================================
# MODULE 07: LOCAL DEV & URL INSPECTION (MER CMS)
# ==============================================================================

do_local_up_all() {
    do_up_all
    do_show_urls
}

do_local_stop_all() {
    do_down_all
}

do_local_restart_all() {
    do_restart_all
    do_show_urls
}

do_local_up_backend() {
    ensure_env
    $COMPOSE up -d mysql redis backend
    echo -e "${GREEN}✔ Backend CMS đã chạy tại: http://localhost:${BACKEND_PORT:-8002}${NC}"
}

do_local_up_frontend() {
    ensure_env
    $COMPOSE up -d frontend frontend_affiliate frontend_controller
    echo -e "${GREEN}✔ Frontends đã chạy: Web: 3001 | Affiliate: 3002 | Controller: 3003${NC}"
}

do_local_up_swagger() {
    ensure_env
    $COMPOSE up -d swagger
    echo -e "${GREEN}✔ Swagger API Docs đã chạy tại: http://localhost:${SWAGGER_PORT:-8089}${NC}"
}

do_show_urls() {
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "${CYAN}🌐 DANH SÁCH TÊN MIỀN & CỔNG TRUY CẬP DỰ ÁN MER CMS                     ${NC}"
    echo -e "${CYAN}========================================================================${NC}"
    echo -e "1. Website Chính:        ${GREEN}https://mercms.shop${NC}        (Local: http://localhost:8082 hoặc :3001)"
    echo -e "2. Admin Backend:        ${GREEN}https://admin.mercms.shop${NC}  (Local: http://localhost:8002)"
    echo -e "3. RESTful API Gateway:  ${GREEN}https://api.mercms.shop${NC}    (Local: http://localhost:8002/api/v1)"
    echo -e "4. Swagger API Docs:     ${GREEN}https://docs.mercms.shop${NC}   (Local: http://localhost:8089)"
    echo -e "5. Affiliate Portal:     ${GREEN}https://affiliate.mercms.shop${NC} (Local: http://localhost:3002)"
    echo -e "6. System Controller:    ${GREEN}https://controller.mercms.shop${NC}(Local: http://localhost:3003)"
    echo -e "7. phpMyAdmin Database:  ${GREEN}https://phpmyadmin.mercms.shop${NC}(Local: http://localhost:8086)"
    echo -e "------------------------------------------------------------------------"
    echo -e "MySQL 8.0 Host Port:     ${YELLOW}13309${NC} (User: mer_user | DB: mer_db)"
    echo -e "Redis 7 Host Port:       ${YELLOW}16381${NC}"
    echo -e "API Authentication Key:  ${YELLOW}${KEY_API:-mer_api_key_2026_secret_mercms_shop}${NC}"
    echo -e "${CYAN}========================================================================${NC}"
}

