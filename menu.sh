#!/usr/bin/env bash
# ==============================================================================
# MER menu.sh — một cửa vào duy nhất: Local hay VPS?
#
#   ./menu.sh                 Hỏi Local/VPS (gợi ý tự nhận diện, Enter = gợi ý)
#   ./menu.sh local           Bật stack local (Docker) + in bảng link check
#   ./menu.sh vps             VPS tự động: backup-full -> update -> health -> link
#   ./menu.sh backup          Backup toàn diện (DB+uploads+.env+manifest)
#   ./menu.sh restore [dir]   Khôi phục toàn diện (mặc định bản mới nhất)
#   ./menu.sh backups|verify|offsite|status|logs|start|stop|restart|links
#   MER_MENU_DRY_RUN=1 ./menu.sh vps    In lệnh sẽ chạy, không thực thi
#
# Logic deploy/backup thật nằm ở manage.sh (scripts/manage.sh) — menu.sh
# chỉ chọn môi trường + điều phối, không viết lại logic song song.
# An toàn: không down -v, không xoá volume, thao tác phá huỷ đều hỏi
# xác nhận, Enter luôn là lựa chọn an toàn/mặc định.
# ==============================================================================
set -uo pipefail

SCRIPT_DIR="$(cd -P "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"
cd "$SCRIPT_DIR" || { echo "Không vào được thư mục MER: $SCRIPT_DIR" >&2; exit 1; }
DRY_RUN="${MER_MENU_DRY_RUN:-0}"

info() { printf '%s\n' "$*"; }
ok()   { printf '✓ %s\n' "$*"; }
warn() { printf '! %s\n' "$*" >&2; }
die()  { printf '✗ %s\n' "$*" >&2; exit 1; }
sect() { printf '\n── %s ──\n' "$*"; }

# Chạy lệnh (hoặc in ra khi dry-run). Lệnh chứa secret không bao giờ đi qua đây.
run() {
    if [[ "$DRY_RUN" == "1" ]]; then printf '[dry-run] %s\n' "$*"; return 0; fi
    "$@"
}

env_get() { # chỉ khoá không bí mật (DOMAIN, cổng)
    local line=""
    [[ -f .env ]] || { printf ''; return 0; }
    line="$(grep -E "^[[:space:]]*$1=" .env 2>/dev/null | tail -n 1 || true)"
    line="${line#*=}"; line="${line%$'\r'}"
    case "$line" in \"*\") line="${line:1:${#line}-2}" ;; \'*\') line="${line:1:${#line}-2}" ;; esac
    printf '%s' "$line"
}
DOMAIN="$(env_get DOMAIN)"; DOMAIN="${DOMAIN:-mercms.shop}"
DOMAIN_ALIAS="$(env_get DOMAIN_ALIAS)"; DOMAIN_ALIAS="${DOMAIN_ALIAS:-mercms.com}"

# --- Nhận diện môi trường -------------------------------------------------
detect_env() {
    if [[ -n "${MER_ENV:-}" ]]; then printf '%s' "$MER_ENV"; return 0; fi
    case "$SCRIPT_DIR" in
        /www/wwwroot/*|/var/www/*) printf 'vps'; return 0 ;;
    esac
    [[ -d /www/server ]] && { printf 'vps'; return 0; }
    printf 'local'
}

ask_env() {
    local suggested; suggested="$(detect_env)"
    sect "MER — bạn đang ở đâu?"
    info "  1) Local   Bật Docker trên máy này + bảng link để check/làm việc"
    info "  2) VPS     Tự động: backup trước -> kéo code mới -> build/up -> health"
    printf 'Chọn [Enter = %s]: ' "$suggested" >&2
    local ans=""; read -r ans || true
    case "$ans" in
        1|local|Local|LOCAL) printf 'local' ;;
        2|vps|VPS|Vps)       printf 'vps' ;;
        "")                  printf '%s' "$suggested" ;;
        *) die "Lựa chọn không hợp lệ: $ans (gõ 1=Local, 2=VPS, hoặc Enter)" ;;
    esac
}

is_wsl() {
    [[ "${MER_FORCE_WSL:-0}" == "1" ]] && return 0
    [[ -n "${WSL_DISTRO_NAME:-}" ]] && return 0
    grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null
}

require_docker() {
    [[ "$DRY_RUN" == "1" ]] && return 0
    if ! command -v docker >/dev/null 2>&1; then
        is_wsl && die "Không thấy docker trong WSL — cài/mở Docker Desktop trên Windows, bật Settings > Resources > WSL integration cho distro này, rồi chạy lại."
        die "Không thấy docker. Cài Docker + Compose v2 trước (Ubuntu: sudo apt install docker.io docker-compose-v2)."
    fi
    docker compose version >/dev/null 2>&1 || die "Không thấy Docker Compose v2 (docker compose)."
    if ! docker info >/dev/null 2>&1; then
        is_wsl && die "Docker Desktop chưa chạy: mở Docker Desktop trên Windows, chờ Running, kiểm tra WSL integration đã bật, rồi chạy lại lệnh này."
        die "Docker daemon chưa chạy hoặc thiếu quyền. Thử: sudo systemctl start docker (và thêm user vào group docker)."
    fi
}

local_compose() { docker compose -f compose.yaml -f compose.dev.yaml -f compose.local.yaml "$@"; }

print_local_links() {
    sect "Link check local (MER)"
    info "  Storefront : http://localhost:13000"
    info "  Admin      : http://localhost:13002/login"
    info "  API        : http://localhost:13001/api/v1"
    info "  API health : http://localhost:13001/api/v1/health"
    info "  OpenAPI    : packages/contracts/openapi/v1.json (file trong repo)"
    info "  pgAdmin    : http://localhost:15050  (bật: docker compose -f compose.yaml -f compose.dev.yaml -f compose.local.yaml --profile admin up -d pgadmin)"
    info "  Postgres   : localhost:5432 (db/user theo .env, mặc định mer/mer)"
}

print_vps_links() {
    sect "Link public (MER)"
    info "  Storefront : https://$DOMAIN"
    info "  Admin      : https://admin.$DOMAIN/login"
    info "  API health : https://api.$DOMAIN/api/v1/health"
    info "  Docs       : https://docs.$DOMAIN"
    info "  Dev Console: https://dev.$DOMAIN/dev-console"
    info "  Dev Console: https://dev.$DOMAIN_ALIAS/dev-console (alias, cần DNS + cert riêng)"
    info "  Realtime   : wss://ws.$DOMAIN/ws + wss://ws.$DOMAIN_ALIAS/ws (health /healthz)"
}

wait_local_health() {
    [[ "$DRY_RUN" == "1" ]] && { info "[dry-run] chờ health api/web/admin"; return 0; }
    local waited=0 timeout_s="${MER_MENU_HEALTH_TIMEOUT_S:-240}" code
    info "Đang chờ stack local healthy (tối đa ${timeout_s}s; lần đầu build có thể lâu)..."
    while (( waited < timeout_s )); do
        code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 http://127.0.0.1:13001/api/v1/health 2>/dev/null || echo 000)"
        if [[ "$code" == "200" ]]; then ok "API health 200 sau ${waited}s."; return 0; fi
        sleep 5; waited=$((waited + 5))
    done
    warn "API chưa healthy sau ${timeout_s}s (mã cuối: ${code:-000}). Xem log: ./menu.sh local logs"
    local_compose ps || true
    return 1
}

# --- Local ------------------------------------------------------------------
local_preflight() {
    require_docker
    if [[ ! -f .env ]]; then
        warn "Chưa có .env — tạo từ .env.example (giá trị dev local, không phải production)."
        run cp .env.example .env
        [[ "$DRY_RUN" == "1" ]] || chmod 600 .env
    fi
    # .env cũ thiếu PGADMIN_DEFAULT_PASSWORD từng chặn cả `up -d db`
    # (Compose interpolate mọi service). Tự sinh ngẫu nhiên, chỉ local,
    # không ghi đè secret thật, không in ra log.
    if [[ "$DRY_RUN" != "1" && -f .env ]]; then
        case "$(env_get PGADMIN_DEFAULT_PASSWORD)" in
            ""|*CHANGE_ME*|*change_me*)
                local secret tmp
                secret="$(head -c 18 /dev/urandom 2>/dev/null | od -An -tx1 | tr -d ' \n')"
                [[ -n "$secret" ]] || secret="$(date +%s%N)-$$-$RANDOM"
                tmp="$(mktemp)"
                grep -vE '^[[:space:]]*PGADMIN_DEFAULT_PASSWORD=' .env > "$tmp" || true
                printf 'PGADMIN_DEFAULT_PASSWORD=%s\n' "$secret" >> "$tmp"
                cat "$tmp" > .env; rm -f "$tmp"; chmod 600 .env 2>/dev/null || true
                info ">> Đã tự sinh PGADMIN_DEFAULT_PASSWORD ngẫu nhiên vào .env local."
                ;;
        esac
    fi
    run mkdir -p uploads backups
    if [[ "$DRY_RUN" != "1" ]]; then
        MER_UPLOADS_DIR="$SCRIPT_DIR/uploads" local_compose config -q \
            || die "Compose local không hợp lệ (lỗi ở trên). Stack cũ giữ nguyên."
        ok "Compose local hợp lệ."
    else
        info "[dry-run] docker compose -f compose.yaml -f compose.dev.yaml -f compose.local.yaml config -q"
    fi
}

local_start() {
    sect "MER LOCAL — bật Docker"
    local_preflight
    run env MER_UPLOADS_DIR="$SCRIPT_DIR/uploads" docker compose \
        -f compose.yaml -f compose.dev.yaml -f compose.local.yaml up -d --build
    # 034: health local fail thì báo fail thật (exit khác 0), không
    # in link rồi coi như xong. Menu tương tác vẫn mở để xử lý tiếp.
    local health_rc=0
    wait_local_health || health_rc=$?
    print_local_links
    return $health_rc
}

local_stop() {
    printf 'Dừng stack local? Volume DB + uploads GIỮ NGUYÊN. Gõ "stop" để dừng (Enter = huỷ): ' >&2
    local ans=""; read -r ans || true
    [[ "$ans" == "stop" ]] || { info "Đã huỷ."; return 0; }
    run env MER_UPLOADS_DIR="$SCRIPT_DIR/uploads" docker compose \
        -f compose.yaml -f compose.dev.yaml -f compose.local.yaml down
    ok "Đã dừng (không xoá volume). Bật lại: ./menu.sh local"
}

local_menu() {
    local_start || true
    [[ -t 0 && -t 1 ]] || return 0
    local choice
    while true; do
        cat <<'EOF'

── MER LOCAL ──
  1) links      In lại bảng link check
  2) status     Trạng thái container
  3) logs       Xem logs (Ctrl+C thoát)
  4) restart    Khởi động lại stack
  5) backup     Backup toàn diện (DB+uploads+.env)
  6) restore    Khôi phục từ backup (chọn bản, có xác nhận)
  7) verify     Khôi phục thử bản mới nhất vào DB tạm
  8) stop       Dừng stack (giữ volume, có xác nhận)
  0) Thoát (stack vẫn chạy)
EOF
        printf 'Chọn: ' >&2; read -r choice || break
        case "$choice" in
            1) print_local_links ;;
            2) run local_compose ps ;;
            3) run local_compose logs -f --tail=200 || true ;;
            4) run env MER_UPLOADS_DIR="$SCRIPT_DIR/uploads" docker compose -f compose.yaml -f compose.dev.yaml -f compose.local.yaml restart; wait_local_health || warn "Stack local chưa healthy sau restart — xem logs (mục 3)." ;;
            5) run env MER_ENV=local bash manage.sh backup-full ;;
            6) run env MER_ENV=local bash manage.sh backups-full; printf 'Thư mục backup (Enter = mới nhất): ' >&2; local d=""; read -r d || true; run env MER_ENV=local bash manage.sh restore-full "$d" ;;
            7) run env MER_ENV=local bash manage.sh backup-verify ;;
            8) local_stop ;;
            0|"") break ;;
            *) warn "Lựa chọn không hợp lệ: $choice" ;;
        esac
    done
}

# --- VPS --------------------------------------------------------------------
vps_preflight() {
    require_docker
    sect "VPS preflight"
    local avail_gb
    avail_gb=$(( $(df -Pk "$SCRIPT_DIR" 2>/dev/null | awk 'NR==2 {print $4+0}') / 1024 / 1024 ))
    info "  Disk trống: ${avail_gb}GB (tối thiểu ${MER_MIN_FREE_GB:-5}GB)"
    if (( avail_gb < ${MER_MIN_FREE_GB:-5} )); then
        [[ "$DRY_RUN" == "1" ]] && warn "[dry-run] Disk trống ${avail_gb}GB < tối thiểu — trên VPS thật sẽ dừng ở đây." \
            || die "Disk sắp đầy — dọn trước (docker image prune; KHÔNG prune volume)."
    fi
    if [[ ! -f .env ]]; then
        [[ "$DRY_RUN" == "1" ]] && warn "[dry-run] Thiếu .env — trên VPS thật sẽ dừng ở đây." \
            || die "Thiếu .env trên VPS — tạo từ .env.production.example, điền giá trị thật, chmod 600."
    fi
    if [[ -f .env ]]; then
        local perm; perm="$(stat -c '%a' .env 2>/dev/null || echo '?')"
        [[ "$perm" == "600" ]] || warn ".env quyền $perm — nên chmod 600 .env (chứa secret)."
    fi
    local cur_branch; cur_branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
    info "  Nhánh hiện tại: $cur_branch @ $(git rev-parse --short HEAD 2>/dev/null || echo '?')"
    info "  Nhánh deploy (MER_DEPLOY_BRANCH): ${MER_DEPLOY_BRANCH:-develop}"
    # Dừng SỚM trước backup nếu update chắc chắn sẽ dừng (sai nhánh /
    # cây tracked bẩn) — tránh backup tốn thời gian rồi mới báo lỗi.
    if [[ "$cur_branch" != "${MER_DEPLOY_BRANCH:-develop}" ]]; then
        [[ "$DRY_RUN" == "1" ]] && warn "[dry-run] Sai nhánh deploy — trên VPS thật sẽ dừng ở đây." \
            || die "Đang ở nhánh '$cur_branch', không phải nhánh deploy '${MER_DEPLOY_BRANCH:-develop}'. Chuyển đúng nhánh rồi chạy lại (script không tự checkout)."
    fi
    if [[ -n "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]]; then
        [[ "$DRY_RUN" == "1" ]] && warn "[dry-run] Cây tracked bẩn — trên VPS thật sẽ dừng ở đây." \
            || die "Cây thư mục có thay đổi tracked chưa commit — xử lý trước (script không stash/reset), rồi chạy lại."
    fi
    # Secret mã hoá 32 byte (MFA/webhook/payment credentials): thiếu/rỗng/
    # CHANGE_ME thì tự sinh ĐÚNG MỘT LẦN ngay tại preflight — TRƯỚC backup
    # pre-update để bản backup chứa khoá mới — ghi vào .env, chmod 600,
    # không in giá trị, không bao giờ ghi đè/xoay khoá đang dùng (xoay =
    # mất khả năng giải mã dữ liệu cũ). manage.sh preflight cũng gọi cơ
    # chế tương tự khi deploy trực tiếp; lần gọi sau là no-op.
    if [[ -f .env ]]; then
        local sk sv secret tmp
        for sk in MER_MFA_SECRET_KEY MER_WEBHOOK_SECRET_KEY MER_PAYMENTS_SECRET_KEY; do
            sv="$(env_get "$sk")"
            case "$sv" in
                ""|CHANGE_ME*) ;;
                *) continue ;;
            esac
            if [[ "$DRY_RUN" == "1" ]]; then
                warn "[dry-run] $sk thiếu/rỗng — trên VPS thật sẽ tự sinh (openssl rand -base64 32) ghi vào .env, không xoay khoá đang dùng."
                continue
            fi
            secret="$(openssl rand -base64 32 2>/dev/null || true)"
            if [[ -z "$secret" ]]; then
                secret="$(head -c 32 /dev/urandom 2>/dev/null | base64 2>/dev/null | tr -d '\n' || true)"
            fi
            if [[ ! "$secret" =~ ^[A-Za-z0-9+/]{43}=$ ]]; then
                warn "$sk: không sinh được khoá (thiếu openssl//dev/urandom?) — tính năng liên quan vẫn fail-closed, sinh tay CHỈ khi thiếu: openssl rand -base64 32"
                continue
            fi
            tmp="$(mktemp ./.env.tmp.XXXXXX)" || {
                warn "$sk: không tạo được file tạm để ghi .env — bỏ qua, tính năng liên quan vẫn fail-closed."
                continue
            }
            chmod 600 "$tmp" 2>/dev/null || true
            grep -vE "^[[:space:]]*${sk}=" .env > "$tmp" || true
            printf '%s=%s\n' "$sk" "$secret" >> "$tmp"
            cat "$tmp" > .env
            rm -f "$tmp"
            chmod 600 .env 2>/dev/null || true
            secret=""
            ok ".env: đã tự sinh $sk (chỉ khi thiếu/rỗng, không ghi đè khoá đang dùng, không in giá trị)."
        done
    fi
}

# VPS tự động tất cả: backup TRƯỚC -> update (manage.sh: preflight, kéo
# code ff-only, build phần đổi, migrate, up, health 2 lớp) -> trạng thái.
# Health fail: manage.sh đã in chẩn đoán; menu in thêm log đuôi + rollback.
vps_auto() {
    # --force: Peter ép làm lại từ đầu; mặc định thông minh tái sử dụng
    # service không đổi (fingerprint trong manage.sh, 011-016).
    local force_env=""
    [[ "${1:-}" == "--force" ]] && force_env="MER_FORCE_REBUILD=1"
    sect "MER VPS — tự động cập nhật an toàn"
    vps_preflight
    sect "1/3 Backup toàn diện TRƯỚC khi update"
    if ! run env MER_ENV=vps bash manage.sh backup-full pre-update; then
        die "Backup trước update THẤT BẠI — dừng, không update khi chưa có đường lui."
    fi
    sect "2/3 Update (kéo code + build + up + health)"
    if ! run env MER_ENV=vps $force_env bash manage.sh update; then
        warn "=============================================================="
        warn "UPDATE THẤT BẠI — container VẪN ĐANG CHẠY BẢN CŨ."
        warn "Health xanh sau đây (nếu chạy riêng) là của stack cũ,"
        warn "KHÔNG phải bản code mới đã deploy. Xem lỗi build/up ở trên."
        warn "=============================================================="
        warn "Log đuôi api/nginx:"
        run docker compose -f compose.yaml -f compose.prod.yaml logs --no-color --tail=50 api nginx || true
        sect "Rollback"
        info "  Code: git log --oneline -5  rồi  git checkout <commit-cũ>  (không reset --hard)"
        info "  Dữ liệu: ./menu.sh restore   (chọn bản pre-update vừa tạo)"
        info "  KHÔNG chạy down -v / xoá volume — dữ liệu vẫn còn nguyên để cứu."
        return 1
    fi
    sect "3/3 Trạng thái"
    local status_rc=0
    run env MER_ENV=vps bash manage.sh status || status_rc=$?
    print_vps_links
    if (( status_rc != 0 )); then
        warn "Update + health đã đạt nhưng lệnh status lỗi (mã $status_rc) — kiểm tra lại bằng ./menu.sh vps status."
        return $status_rc
    fi
    ok "VPS xong. Backup pre-update nằm trong thư mục backup-full mới nhất (./menu.sh backups)."
}

vps_menu() {
    [[ -t 0 && -t 1 ]] || { vps_auto; return $?; }
    local choice
    while true; do
        cat <<'EOF'

── MER VPS ──
  1) auto       Tự động: backup -> update -> health -> link (khuyên dùng)
  2) status     Trạng thái tổng quan
  3) health     Kiểm tra sức khoẻ 2 lớp
  4) logs       Xem logs (Ctrl+C thoát)
  5) backup     Backup toàn diện ngay
  6) restore    Khôi phục từ backup (chọn bản, có xác nhận)
  7) verify     Khôi phục thử bản mới nhất vào DB tạm
  8) offsite    Đẩy backup mới nhất ra ngoài máy
  9) schedule   Cài cron backup 02:30 + verify hằng tuần
  0) Thoát
EOF
        printf 'Chọn [Enter = 1 auto]: ' >&2; read -r choice || break
        case "$choice" in
            1|"") vps_auto || true ;;
            2) run env MER_ENV=vps bash manage.sh status ;;
            3) run env MER_ENV=vps bash manage.sh health || true ;;
            4) run docker compose -f compose.yaml -f compose.prod.yaml logs -f --tail=200 || true ;;
            5) run env MER_ENV=vps bash manage.sh backup-full ;;
            6) run env MER_ENV=vps bash manage.sh backups-full; printf 'Thư mục backup (Enter = mới nhất): ' >&2; local d=""; read -r d || true; run env MER_ENV=vps bash manage.sh restore-full "$d" ;;
            7) run env MER_ENV=vps bash manage.sh backup-verify ;;
            8) run env MER_ENV=vps bash manage.sh backup-offsite ;;
            9) run env MER_ENV=vps bash manage.sh backup-schedule ;;
            0) break ;;
            *) warn "Lựa chọn không hợp lệ: $choice" ;;
        esac
    done
}

usage() {
    cat <<'EOF'
MER menu.sh — Local hay VPS, một cửa vào.

  ./menu.sh                  Hỏi Local/VPS (Enter = gợi ý tự nhận diện)
  ./menu.sh local            Bật Docker local + bảng link check + menu
  ./menu.sh local start|stop|restart|status|logs|links
  ./menu.sh vps              Menu VPS (không terminal: chạy auto luôn)
  ./menu.sh vps auto [--force] Backup-full -> update thông minh (chỉ service đổi; --force làm lại từ đầu) -> health
  ./menu.sh vps ssl-auto [--panel-install]  SSL hai domain: DNS 14 host -> gateway -> cert -> health
  ./menu.sh backup           Backup toàn diện: DB + uploads + .env(600)
                             + manifest commit + SHA256SUMS (xoay 7 ngày/4 tuần,
                             tự đẩy offsite nếu có MER_BACKUP_OFFSITE_CMD)
  ./menu.sh restore [dir]    Khôi phục toàn diện (kiểm checksum, tự backup
                             trạng thái hiện tại trước, gõ xác nhận)
  ./menu.sh backups          Danh sách backup
  ./menu.sh verify           Khôi phục thử bản mới nhất vào DB tạm duy nhất
  ./menu.sh vps backup-verify [dir]  Như verify, ép môi trường VPS (alias restore-drill)
  ./menu.sh offsite          Đẩy backup mới nhất ra ngoài máy
  ./menu.sh schedule         Cron backup 02:30 hằng ngày + verify hằng tuần
  ./menu.sh pilot-check      Cổng sẵn sàng pilot 30 ngày/1 chi nhánh (chỉ đọc)
  ./menu.sh status|logs|links
  MER_MENU_DRY_RUN=1 ./menu.sh vps auto    In lệnh sẽ chạy, không thực thi

Chống sập: container chết -> restart unless-stopped (prod) + ./menu.sh vps;
mất volume DB/uploads -> ./menu.sh restore; mất cả VPS -> cần offsite
(MER_BACKUP_OFFSITE_CMD trong .env) — backup chỉ trên cùng VPS là chưa đủ.
Không bao giờ: down -v, xoá volume, reset --hard, stash.
EOF
}

main() {
    local cmd="${1:-}"
    case "$cmd" in
        "" )
            if [[ -t 0 && -t 1 ]]; then
                local env; env="$(ask_env)"
                if [[ "$env" == "local" ]]; then local_menu; else vps_menu; fi
            else
                usage
            fi
            ;;
        local)
            shift
            case "${1:-menu}" in
                menu) local_menu ;;
                start|up) local_start ;;
                stop|down) local_stop ;;
                restart) run env MER_UPLOADS_DIR="$SCRIPT_DIR/uploads" docker compose -f compose.yaml -f compose.dev.yaml -f compose.local.yaml restart; wait_local_health || { print_local_links; return 1; }; print_local_links ;;
                status|ps) run local_compose ps ;;
                logs) shift; run local_compose logs -f --tail=200 "$@" ;;
                links) print_local_links ;;
                *) die "local: dùng start|stop|restart|status|logs|links" ;;
            esac
            ;;
        vps)
            shift
            case "${1:-menu}" in
                menu) vps_menu ;;
                auto|update|deploy) shift; vps_auto "${1:-}" ;;
                status) run env MER_ENV=vps bash manage.sh status ;;
                health) run env MER_ENV=vps bash manage.sh health ;;
                backup-verify|restore-drill) shift; run env MER_ENV=vps bash manage.sh backup-verify "${1:-}" ;;
                ssl-auto) shift; run env MER_ENV=vps bash manage.sh ssl-auto "$@" ;;
                pilot-check) run env MER_ENV=vps bash manage.sh pilot-check ;;
                logs) shift; run docker compose -f compose.yaml -f compose.prod.yaml logs -f --tail=200 "$@" ;;
                links) print_vps_links ;;
                *) die "vps: dùng auto|status|health|backup-verify|ssl-auto|pilot-check|logs|links" ;;
            esac
            ;;
        backup)   run env MER_ENV="$(detect_env)" bash manage.sh backup-full "${2:-}" ;;
        restore)  run env MER_ENV="$(detect_env)" bash manage.sh restore-full "${2:-}" ;;
        backups)  run env MER_ENV="$(detect_env)" bash manage.sh backups-full ;;
        verify|restore-drill) run env MER_ENV="$(detect_env)" bash manage.sh backup-verify "${2:-}" ;;
        offsite)  run env MER_ENV="$(detect_env)" bash manage.sh backup-offsite "${2:-}" ;;
        schedule) run env MER_ENV="$(detect_env)" bash manage.sh backup-schedule ;;
        pilot-check) run env MER_ENV="$(detect_env)" bash manage.sh pilot-check ;;
        status)   if [[ "$(detect_env)" == "local" ]]; then run local_compose ps; else run env MER_ENV=vps bash manage.sh status; fi ;;
        logs)     shift; if [[ "$(detect_env)" == "local" ]]; then run local_compose logs -f --tail=200 "$@"; else run docker compose -f compose.yaml -f compose.prod.yaml logs -f --tail=200 "$@"; fi ;;
        links)    if [[ "$(detect_env)" == "local" ]]; then print_local_links; else print_vps_links; fi ;;
        help|-h|--help) usage ;;
        *) die "Lệnh không rõ: $cmd — xem ./menu.sh help" ;;
    esac
}

main "$@"
