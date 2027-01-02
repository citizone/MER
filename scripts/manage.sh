#!/usr/bin/env bash
# ==============================================================================
# MER — Trình điều khiển toàn bộ hệ thống Docker Compose (project: mer-cms)
# ==============================================================================
# Bản nâng cấp "thông minh & an toàn hơn" của mẫu manage.sh (WECONS):
#   * status  : một bảng tổng quan — container/health, git, hạn SSL, disk, .env
#   * deploy  : preflight -> kéo code AN TOÀN -> build -> kiểm tra sức khoẻ 2 lớp
#   * update  : chỉ build lại dịch vụ ứng với phần code chưa deploy
#               (so marker .mer-deployed-revision với HEAD, không chỉ
#               dựa vào việc lần pull này có commit mới hay không)
#   * ssl     : bọc infra/scripts/*; gia hạn xong nạp lại CẢ MER nginx lẫn
#               nginx của panel (panel đọc cert trực tiếp từ volume)
#   * backup  : pg_dump ra NGOÀI repo + xoay vòng; restore luôn sao lưu trước
#
# NGUYÊN TẮC AN TOÀN (không thương lượng — bài học mất ảnh production của
# dự án chị em, nơi script cũ chạy git stash + reset --hard):
#   * KHÔNG BAO GIỜ: git stash | git reset --hard | docker compose down -v
#     | docker volume rm/prune. Kéo code = fetch + merge --ff-only.
#   * Cây thư mục có thay đổi chưa commit -> DỪNG, báo rõ, không tự xử lý.
#   * down / rebuild-clean / restore bắt buộc gõ đúng từ xác nhận.
#   * Không bao giờ in giá trị bí mật trong .env — chỉ kiểm tra tên khoá.
#
# Cấu hình qua biến môi trường (không bắt buộc):
#   MER_DEPLOY_BRANCH   nhánh deploy            (mặc định: develop)
#   MER_BACKUP_DIR      thư mục sao lưu         (mặc định: /www/wwwroot/mer-backups)
#   MER_BACKUP_KEEP     số bản sao lưu giữ lại  (mặc định: 7)
#   MER_MIN_FREE_GB     disk trống tối thiểu    (mặc định: 5 GB)
#   MER_DB_ACCESS=1     thêm overlay compose.db-access.yaml (db qua 15432;
#                       đặt trong shell hoặc trong .env trên VPS)
#   MER_ENV=local       dùng bộ compose local (compose.dev+compose.local,
#                       backup/uploads trong repo) — menu.sh tự đặt;
#                       mặc định vps (compose.prod) như trước
#   MER_BACKUP_OFFSITE_CMD  lệnh đẩy backup-full ra ngoài máy (hook tuỳ
#                       chọn, mặc định tắt; nhận đường dẫn qua biến
#                       MER_BACKUP_PATH, vd: rclone copy "$MER_BACKUP_PATH" remote:mer/)
#   MER_BACKUP_FULL_KEEP_DAYS / _WEEKS  giữ backup-full: mọi bản trong
#                       N ngày + bản mới nhất mỗi tuần trong M tuần (7/4)
# ==============================================================================

# Không dùng -e: script điều khiển phải tự quyết định lỗi nào là chí mạng,
# lỗi nào chỉ là cảnh báo (đặc biệt trong menu tương tác và status).
set -uo pipefail

# --------------------------------------------------------------------------
# 0. Định vị thư mục dự án + hằng số
# --------------------------------------------------------------------------
if [[ -n "${MER_PROJECT_DIR:-}" && -f "${MER_PROJECT_DIR}/compose.yaml" ]]; then
    PROJECT_DIR="$MER_PROJECT_DIR"
else
    _src="${BASH_SOURCE[0]}"
    while [[ -h "$_src" ]]; do
        _d="$(cd -P "$(dirname "$_src")" >/dev/null 2>&1 && pwd)"
        _src="$(readlink "$_src")"
        [[ "$_src" != /* ]] && _src="$_d/$_src"
    done
    PROJECT_DIR="$(cd -P "$(dirname "$_src")/.." >/dev/null 2>&1 && pwd)"
    unset _src _d
fi
cd "$PROJECT_DIR" || { echo "Không vào được thư mục dự án: $PROJECT_DIR" >&2; exit 1; }

MER_ENV="${MER_ENV:-vps}"
DEPLOY_BRANCH="${MER_DEPLOY_BRANCH:-develop}"
# WSL (Windows 11): clone trên /mnt/c (NTFS) chậm và chmod 600 không có
# hiệu lực -> backup local mặc định để trong home Linux (~/mer-backups).
# MER_FORCE_WSL=1 chỉ để test logic. Không tự dời/xoá backup cũ.
is_wsl() {
    [[ "${MER_FORCE_WSL:-0}" == "1" ]] && return 0
    [[ -n "${WSL_DISTRO_NAME:-}" ]] && return 0
    grep -qi microsoft /proc/sys/kernel/osrelease 2>/dev/null
}
if [[ "$MER_ENV" == "local" ]]; then
    if [[ -z "${MER_BACKUP_DIR:-}" ]] && is_wsl && [[ "$PROJECT_DIR" == /mnt/* ]]; then
        BACKUP_DIR="$HOME/mer-backups"
    else
        BACKUP_DIR="${MER_BACKUP_DIR:-$PROJECT_DIR/backups}"
    fi
    UPLOADS_DIR_DEFAULT="$PROJECT_DIR/uploads"
else
    BACKUP_DIR="${MER_BACKUP_DIR:-/www/wwwroot/mer-backups}"
    UPLOADS_DIR_DEFAULT="/www/wwwroot/mer-uploads"
fi
BACKUP_KEEP="${MER_BACKUP_KEEP:-7}"
BACKUP_FULL_KEEP_DAYS="${MER_BACKUP_FULL_KEEP_DAYS:-7}"
BACKUP_FULL_KEEP_WEEKS="${MER_BACKUP_FULL_KEEP_WEEKS:-4}"
MIN_FREE_GB="${MER_MIN_FREE_GB:-5}"
PANEL_NGINX_BIN="${MER_PANEL_NGINX_BIN:-/www/server/nginx/sbin/nginx}"
PANEL_NGINX_CONF="${MER_PANEL_NGINX_CONF:-/www/server/nginx/conf/nginx.conf}"
PANEL_NGINX_PREFIX="${MER_PANEL_NGINX_PREFIX:-/www/server/nginx/}"
PANEL_NGINX_PID_FILES="${MER_PANEL_NGINX_PID_FILES:-/www/server/nginx/logs/nginx.pid /var/run/nginx.pid}"
PANEL_NGINX_INITD="${MER_PANEL_NGINX_INITD:-/etc/init.d/nginx}"
PANEL_VHOST_DIR="${MER_PANEL_VHOST_DIR:-/www/server/panel/vhost/nginx}"
# Gateway public thật trên VPS (011-013): nginx HỆ THỐNG Ubuntu
# (/usr/sbin/nginx, sites-enabled/mercms.shop.conf) giữ 80/443, KHÔNG
# phải aaPanel nginx — sửa vhost panel không tác động traffic public.
# ssl-auto --panel-install dò cả hai nơi, ưu tiên file hệ thống.
SYSTEM_NGINX_BIN="${MER_SYSTEM_NGINX_BIN:-/usr/sbin/nginx}"
SYSTEM_NGINX_CONF="${MER_SYSTEM_NGINX_CONF:-/etc/nginx/nginx.conf}"
SYSTEM_NGINX_SITES_DIR="${MER_SYSTEM_NGINX_SITES_DIR:-/etc/nginx/sites-enabled}"
SYSTEM_NGINX_PID_FILES="${MER_SYSTEM_NGINX_PID_FILES:-/var/run/nginx.pid}"
LE_VOLUME="mer-cms_mer-letsencrypt"

# Marker ghi SHA git đã deploy THÀNH CÔNG (build + up + health đạt) lên
# máy này. cmd_update so marker với HEAD để quyết định bỏ qua build hay
# không: code có thể đã được kéo ngoài manage.sh (git pull tay, lần
# update trước bị ngắt giữa chừng...) khiến HEAD mới hơn container đang
# chạy dù lần pull này không có commit mới. File này là trạng thái của
# từng máy, không commit vào git (đã có trong .gitignore).
DEPLOYED_REVISION_FILE="$PROJECT_DIR/.mer-deployed-revision"
# Fingerprint từng service sau deploy thành công (011-016): hash đầu
# vào thật (git blob của path thuộc service + khối compose của service
# + build-arg env) để update sau chỉ rebuild/recreate service đổi,
# còn lại tái sử dụng container/image. Trạng thái từng máy, gitignore.
SERVICE_FINGERPRINT_FILE="${MER_SERVICE_FINGERPRINT_FILE:-$PROJECT_DIR/.mer-service-fingerprints}"
FORCE_REBUILD="${MER_FORCE_REBUILD:-0}"

CORE_SERVICES=(db migrate api realtime web worker frontend nginx certbot)
BUILDABLE_SERVICES=(api realtime worker web frontend)   # có build: trong compose
RECREATE_ONLY_SERVICES=(db nginx certbot docs pgadmin)

# --------------------------------------------------------------------------
# 1. Tiện ích hiển thị + xác nhận
# --------------------------------------------------------------------------
if [[ -t 1 ]]; then
    C_OK=$'\033[1;32m'; C_WARN=$'\033[1;33m'; C_ERR=$'\033[1;31m'
    C_DIM=$'\033[2m'; C_BOLD=$'\033[1m'; C_OFF=$'\033[0m'
else
    C_OK=""; C_WARN=""; C_ERR=""; C_DIM=""; C_BOLD=""; C_OFF=""
fi
info() { printf '%s\n' "$*"; }
ok()   { printf '%s✓%s %s\n' "$C_OK" "$C_OFF" "$*"; }
warn() { printf '%s!%s %s\n' "$C_WARN" "$C_OFF" "$*" >&2; }
err()  { printf '%s✗%s %s\n' "$C_ERR" "$C_OFF" "$*" >&2; }
die()  { err "$*"; exit 1; }
sect() { printf '\n%s── %s %s\n' "$C_BOLD" "$*" "$C_OFF"; }

# Gõ đúng từ xác nhận mới chạy tiếp (cho down / rebuild-clean / restore).
confirm_typed() {
    local word="$1" prompt="$2" ans=""
    printf '%s%s%s\n' "$C_WARN" "$prompt" "$C_OFF" >&2
    printf 'Gõ đúng "%s" để tiếp tục (Enter = huỷ): ' "$word" >&2
    read -r ans || true
    [[ "$ans" == "$word" ]]
}

# --------------------------------------------------------------------------
# 2. Truy cập .env — CHỈ theo tên khoá, không bao giờ in giá trị bí mật
# --------------------------------------------------------------------------
ENV_FILE="$PROJECT_DIR/.env"

# env_get KEY -> in giá trị (chỉ dùng cho khoá KHÔNG bí mật: DOMAIN, cổng...)
env_get() {
    local key="$1" line=""
    [[ -f "$ENV_FILE" ]] || { printf ''; return 0; }
    line="$(grep -E "^[[:space:]]*${key}=" "$ENV_FILE" 2>/dev/null | tail -n 1 || true)"
    [[ -z "$line" ]] && { printf ''; return 0; }
    line="${line#*=}"
    line="${line%$'\r'}"
    # Bỏ cặp nháy bao ngoài nếu có
    case "$line" in
        \"*\") line="${line:1:${#line}-2}" ;;
        \'*\') line="${line:1:${#line}-2}" ;;
    esac
    printf '%s' "$line"
}

# env_present KEY -> 0 nếu khoá tồn tại và có giá trị khác rỗng
env_present() {
    [[ -n "$(env_get "$1")" ]]
}

# ensure_encryption_secret_keys: khoá mã hoá 32 byte (MFA/webhook/payment
# credentials) thiếu/rỗng/còn giá trị mẫu CHANGE_ME trong .env thì tự sinh
# ĐÚNG MỘT LẦN khi deploy VPS (openssl rand -base64 32) và ghi vào .env —
# tính năng liên quan hết fail-closed, health/status không còn cảnh báo
# thiếu. Khoá đã có giá trị thật thì KHÔNG BAO GIỜ ghi đè/xoay (xoay khoá
# đang dùng = mất khả năng giải mã dữ liệu cũ), kể cả khi định dạng lạ
# (env_sanity chỉ cảnh báo). Không in giá trị khoá ra log, chỉ in tên khoá.
# Ghi qua file tạm cùng thư mục rồi cat đè (giữ inode/quyền sở hữu), xong
# chmod 600 .env. Chỉ chạy ở MER_ENV=vps; status/health/pilot-check là
# chỉ-đọc nên không gọi hàm này.
ensure_encryption_secret_keys() {
    [[ "$MER_ENV" == "vps" ]] || return 0
    [[ -f "$ENV_FILE" ]] || return 0
    local sk sv secret tmp
    for sk in MER_MFA_SECRET_KEY MER_WEBHOOK_SECRET_KEY MER_PAYMENTS_SECRET_KEY; do
        sv="$(env_get "$sk")"
        case "$sv" in
            ""|CHANGE_ME*) ;;
            *) continue ;;
        esac
        secret="$(openssl rand -base64 32 2>/dev/null || true)"
        if [[ -z "$secret" ]]; then
            secret="$(head -c 32 /dev/urandom 2>/dev/null | base64 2>/dev/null | tr -d '\n' || true)"
        fi
        if [[ ! "$secret" =~ ^[A-Za-z0-9+/]{43}=$ ]]; then
            warn ".env: không sinh được $sk (thiếu openssl//dev/urandom?) — tính năng liên quan vẫn fail-closed, sinh tay CHỈ khi thiếu: openssl rand -base64 32"
            continue
        fi
        tmp="$(mktemp "$(dirname "$ENV_FILE")/.env.tmp.XXXXXX")" || {
            warn ".env: không tạo được file tạm để ghi $sk — bỏ qua, tính năng liên quan vẫn fail-closed."
            continue
        }
        chmod 600 "$tmp" 2>/dev/null || true
        grep -vE "^[[:space:]]*${sk}=" "$ENV_FILE" > "$tmp" || true
        printf '%s=%s\n' "$sk" "$secret" >> "$tmp"
        cat "$tmp" > "$ENV_FILE"
        rm -f "$tmp"
        chmod 600 "$ENV_FILE" 2>/dev/null || true
        secret=""
        ok ".env: đã tự sinh $sk (chỉ khi thiếu/rỗng, không ghi đè khoá đang dùng, không in giá trị)."
    done
}

DOMAIN="$(env_get DOMAIN)";            DOMAIN="${DOMAIN:-mercms.shop}"
DOMAIN_ALIAS="$(env_get DOMAIN_ALIAS)"; DOMAIN_ALIAS="${DOMAIN_ALIAS:-mercms.com}"
HTTPS_PORT="$(env_get MER_HTTPS_PORT)"; HTTPS_PORT="${HTTPS_PORT:-18443}"
REALTIME_HOST_PORT="$(env_get REALTIME_HOST_PORT)"; REALTIME_HOST_PORT="${REALTIME_HOST_PORT:-13003}"
HTTP_PORT="$(env_get MER_HTTP_PORT)";   HTTP_PORT="${HTTP_PORT:-18080}"
UPLOADS_DIR="$(env_get MER_UPLOADS_DIR)"
if [[ "$MER_ENV" == "local" && "$UPLOADS_DIR" == /www/* ]]; then UPLOADS_DIR=""; fi
UPLOADS_DIR="${UPLOADS_DIR:-$UPLOADS_DIR_DEFAULT}"
# compose.local.yaml bind-mount tương đối ./uploads; export để compose và
# backup cùng nhìn một thư mục tuyệt đối.
[[ "$MER_ENV" == "local" ]] && export MER_UPLOADS_DIR="$UPLOADS_DIR"
PG_DB="$(env_get POSTGRES_DB)";        PG_DB="${PG_DB:-mer}"
PG_USER="$(env_get POSTGRES_USER)";    PG_USER="${PG_USER:-mer}"

# --------------------------------------------------------------------------
# 3. Docker Compose — luôn dùng đúng bộ file production của MER
# --------------------------------------------------------------------------
if [[ "$MER_ENV" == "local" ]]; then
    COMPOSE_FILES=(-f compose.yaml -f compose.dev.yaml -f compose.local.yaml)
else
    COMPOSE_FILES=(-f compose.yaml -f compose.prod.yaml)
fi
# Overlay DB dev cho laptop (ARCH-28): bật bằng MER_DB_ACCESS=1 trong
# shell HOẶC trong .env trên VPS — để deploy/update không vô tình đóng
# cổng 15432 khi tạo lại container db. Tắt hẳn: MER_DB_ACCESS=0.
DB_ACCESS="${MER_DB_ACCESS:-$(env_get MER_DB_ACCESS)}"
if [[ "$DB_ACCESS" == "1" && "$MER_ENV" != "local" ]]; then
    COMPOSE_FILES+=(-f compose.db-access.yaml)
fi
# COMPOSE_BAKE builds independent services (backend image + frontend)
# in parallel through BuildKit instead of one after another.
dc()          { COMPOSE_BAKE=true docker compose "${COMPOSE_FILES[@]}" "$@"; }
dc_admin()    { dc --profile admin "$@"; }
dc_docs()     { dc --profile docs "$@"; }

docker_down_hint() {
    if is_wsl; then
        err "Docker chưa chạy trên Windows 11. Xử lý theo thứ tự:"
        err "  1) Mở Docker Desktop trên Windows, chờ trạng thái Running (biểu tượng cá voi hết quay)."
        err "  2) Docker Desktop > Settings > Resources > WSL integration: bật cho distro này."
        err "  3) Quay lại terminal WSL, chạy lại đúng lệnh vừa rồi."
    else
        err "Docker daemon không chạy (hoặc không có quyền). Thử: sudo systemctl start docker"
    fi
}

require_docker() {
    if ! command -v docker >/dev/null 2>&1; then
        is_wsl && err "Không thấy lệnh docker trong WSL — cài Docker Desktop trên Windows + bật WSL integration (Settings > Resources > WSL integration)."
        die "Không thấy lệnh docker trên máy này."
    fi
    docker compose version >/dev/null 2>&1 || die "Không thấy Docker Compose v2 (docker compose)."
    docker info >/dev/null 2>&1 || { docker_down_hint; die "Docker daemon chưa sẵn sàng — chưa backup/restore được."; }
}

# Local chỉ backup DB trong container local. Nếu .env local trỏ DATABASE_URL
# tới host mercms.shop mà DB không phải mer_dev -> khả năng là production:
# dừng hẳn (cùng chốt an toàn với scripts/dev-local.mjs), không in URL/secret.
guard_local_database_url() {
    [[ "$MER_ENV" == "local" ]] || return 0
    local url hostport dbname
    url="$(env_get DATABASE_URL)"
    [[ "$url" == *"@"* ]] || return 0
    hostport="${url##*@}"; hostport="${hostport%%/*}"
    dbname="${url##*/}"; dbname="${dbname%%\?*}"
    if [[ "$hostport" == *mercms.shop* && "$dbname" != "mer_dev" ]]; then
        die "DỪNG: .env local trỏ DATABASE_URL tới $hostport/$dbname (không phải mer_dev) — nghi production. Backup local chỉ dành cho DB container local/dev; sửa .env/.env.local rồi chạy lại."
    fi
}

# Local: tự bootstrap .env để máy mới clone/WSL chạy ngay, không bắt
# người dùng tự chế secret. Chỉ local — VPS thiếu biến vẫn fail rõ.
# Không ghi đè secret thật đã có, không in secret ra log.
ensure_local_env() {
    [[ "$MER_ENV" == "local" ]] || return 0
    if [[ ! -f "$ENV_FILE" ]]; then
        [[ -f "$PROJECT_DIR/.env.example" ]] || return 0
        cp "$PROJECT_DIR/.env.example" "$ENV_FILE"
        chmod 600 "$ENV_FILE" 2>/dev/null || true
        info ">> Chưa có .env — đã tạo từ .env.example (chỉ dùng local)."
    fi
    env_present PGADMIN_DEFAULT_EMAIL || printf '\nPGADMIN_DEFAULT_EMAIL=admin@mer.local\n' >> "$ENV_FILE"
    local cur; cur="$(env_get PGADMIN_DEFAULT_PASSWORD)"
    case "$cur" in
        ""|*CHANGE_ME*|*change_me*)
            local secret tmp
            secret="$(head -c 18 /dev/urandom 2>/dev/null | od -An -tx1 | tr -d ' \n')"
            [[ -n "$secret" ]] || secret="$(date +%s%N)-$$-$RANDOM"
            tmp="$(mktemp)"
            grep -vE '^[[:space:]]*PGADMIN_DEFAULT_PASSWORD=' "$ENV_FILE" > "$tmp" || true
            printf 'PGADMIN_DEFAULT_PASSWORD=%s\n' "$secret" >> "$tmp"
            cat "$tmp" > "$ENV_FILE"; rm -f "$tmp"
            chmod 600 "$ENV_FILE" 2>/dev/null || true
            info ">> Đã tự sinh PGADMIN_DEFAULT_PASSWORD ngẫu nhiên vào .env local (không in ra log)."
            ;;
    esac
}

# Đảm bảo container db chạy + pg_isready trước pg_dump/restore/verify.
# Local (kể cả WSL/Windows): tự up -d db rồi chờ. VPS: giữ hành vi cũ,
# chỉ báo rõ thay vì lỗi pg_dump chung chung (không tự bật dịch vụ prod).
ensure_db_running() {
    ensure_local_env
    require_docker
    guard_local_database_url
    if dc exec -T db pg_isready -q -U "$PG_USER" -d "$PG_DB" >/dev/null 2>&1; then
        return 0
    fi
    if [[ "$MER_ENV" != "local" ]]; then
        dc ps db >&2 || true
        die "Container db chưa chạy/chưa sẵn sàng trên VPS — kiểm tra: $0 ps ; bật riêng db: $0 up db (script không tự bật dịch vụ production)."
    fi
    info ">> Container db local chưa chạy — tự bật riêng db (chưa bật cả stack)..."
    local up_out
    if ! up_out="$(dc up -d db 2>&1)"; then
        printf '%s\n' "$up_out" >&2
        dc ps >&2 || true
        # Báo đúng nguyên nhân, không đổ chung cho Docker Desktop/5432.
        if printf '%s' "$up_out" | grep -qiE 'required variable|is missing a value|must be set'; then
            err "Thiếu biến trong .env (xem dòng lỗi ở trên) — bổ sung biến đó vào .env rồi chạy lại. Không phải lỗi Docker Desktop/cổng."
        elif printf '%s' "$up_out" | grep -qiE 'port is already allocated|address already in use|bind.*failed'; then
            err "Cổng 5432 đang bị chiếm (Postgres/WAMP trên Windows?) — tắt dịch vụ đó hoặc đổi cổng db trong compose.dev.yaml rồi chạy lại."
        elif printf '%s' "$up_out" | grep -qiE 'cannot connect to the docker daemon|docker daemon is not running'; then
            docker_down_hint
        else
            dc logs --no-color --tail=30 db >&2 || true
        fi
        die "Không bật được container db local (log ở trên). Sửa xong chạy lại lệnh backup."
    fi
    [[ -n "$up_out" ]] && printf '%s\n' "$up_out"
    local waited=0 timeout_s="${MER_DB_WAIT_TIMEOUT_S:-120}"
    while (( waited < timeout_s )); do
        dc exec -T db pg_isready -q -U "$PG_USER" -d "$PG_DB" >/dev/null 2>&1 && { ok "db local sẵn sàng sau ${waited}s."; return 0; }
        sleep 2; waited=$((waited + 2))
    done
    dc logs --no-color --tail=30 db >&2 || true
    die "db local chưa sẵn sàng sau ${timeout_s}s (log ở trên)."
}

# Cảnh báo 1 lần khi backup nằm trên NTFS (/mnt/*): chmod 600 vô hiệu.
warn_backup_dir_fs() {
    if is_wsl && [[ "$BACKUP_DIR" == /mnt/* ]]; then
        warn "Backup đang nằm trên ổ Windows ($BACKUP_DIR): chậm + chmod 600 cho env.backup KHÔNG có hiệu lực trên NTFS."
        warn "Nên đặt MER_BACKUP_DIR=\$HOME/mer-backups (filesystem Linux) hoặc clone repo vào ~/."
    fi
}

# DEPLOY-FIX-2212b: compose.prod.yaml từng hỏng YAML (thụt lề sai 1
# dòng env) và chỉ lộ ra ở bước build sau khi đã pull code. Validate
# bằng chính Docker Compose (parse + interpolation, -q không in cấu
# hình/bí mật) TRƯỚC mọi build/up/migrate: lỗi cấu hình dừng sớm,
# stack cũ giữ nguyên, marker deploy không ghi. Gọi ở preflight và
# ngay sau safe_pull (code vừa kéo mới là code sẽ deploy).
validate_compose() {
    dc config -q >/dev/null || die "Compose config KHÔNG hợp lệ (xem lỗi parse/interpolation ở trên). Dừng trước build/up — stack cũ giữ nguyên, marker deploy KHÔNG ghi. Sửa compose rồi chạy lại update."
    ok "Compose config hợp lệ (${COMPOSE_FILES[*]})."
}

# Trạng thái health của 1 container (running/healthy/...), rỗng nếu chưa có
container_state() {
    docker inspect --format '{{.State.Status}}{{if .State.Health}}/{{.State.Health.Status}}{{end}}' "mer-cms-$1" 2>/dev/null || printf ''
}


# DEPLOY-FIX-2212: compose.prod.yaml khai báo volume production là
# external (ghim đúng tên thật) để hết cảnh báo "already exists but
# was not created by Docker Compose" và down -v không đụng được.
# External thiếu volume thì compose up fail-closed. Hàm này chỉ
# inspect/create-khi-thiếu, KHÔNG bao giờ xoá: trên VPS hiện tại là
# no-op. Riêng volume DB thiếu trên máy production cũ là dấu hiệu
# sai máy/sai tên — bắt xác nhận thay vì tự tạo DB rỗng che mất.
ensure_external_volumes() {
    [[ "$MER_ENV" == "local" ]] && return 0
    local vol
    for vol in mer-cms_mer-nginx-signal mer-cms_mer-letsencrypt mer-cms_mer-certbot-www mer-cms_mer-nginx-cache; do
        if ! docker volume inspect "$vol" >/dev/null 2>&1; then
            warn "Volume external $vol chưa tồn tại — tạo mới (rỗng)."
            docker volume create "$vol" >/dev/null || die "Không tạo được volume $vol"
        fi
    done
    if ! docker volume inspect mer-cms_mer-db >/dev/null 2>&1; then
        warn "Volume DB mer-cms_mer-db KHÔNG tồn tại. Nếu đây là máy production cũ: DỪNG, kiểm tra lại máy/tên volume/restore trước."
        confirm_typed "create-db-volume" "Chỉ tạo DB rỗng khi đây là cài đặt mới hoàn toàn." \
            || die "Đã huỷ — không tự tạo volume DB rỗng."
        docker volume create mer-cms_mer-db >/dev/null || die "Không tạo được mer-cms_mer-db"
    fi
}

# Bảng trạng thái từng dịch vụ lõi (status/health/restart/exit/OOM).
# In TRƯỚC log đuôi dài để dòng "dịch vụ nào fail" không bị chôn dưới
# hàng trăm dòng log như các lần up fail 22-23/12.
stack_state_summary() {
    local svc line
    for svc in "${CORE_SERVICES[@]}"; do
        line="$(docker inspect --format '{{.State.Status}}{{if .State.Health}}/{{.State.Health.Status}}{{end}} RestartCount={{.RestartCount}} ExitCode={{.State.ExitCode}} OOMKilled={{.State.OOMKilled}}' "mer-cms-$svc" 2>/dev/null || true)"
        printf '  %-10s %s\n' "$svc" "${line:-(chưa tạo container)}"
    done
}

# migrate là one-shot: exited + ExitCode != 0 nghĩa là gate
# service_completed_successfully của api/worker/web đã fail thật.
# Trường hợp này KHÔNG retry up hội tụ (chạy lại seed nặng vô ích);
# các gate còn lại (web/frontend unhealthy thoáng qua lúc cold start
# làm nginx depends_on service_healthy fail) thì retry được.
migrate_failed() {
    local st="" ec=""
    read -r st ec <<< "$(docker inspect --format '{{.State.Status}} {{.State.ExitCode}}' mer-cms-migrate 2>/dev/null || true)"
    [[ "$st" == "exited" && -n "$ec" && "$ec" != "0" ]]
}

# Tóm tắt lỗi up từ output compose đã bắt lại: trích đúng dòng compose
# nêu tên container/gate fail (dependency failed / is unhealthy /
# exited with code...) thay vì để nó trôi qua rồi bị log chẩn đoán đè.
up_failure_summary() {
    local log="$1" hits=""
    sect "Up fail — dịch vụ/gate nào fail (trích từ output compose)"
    hits="$(grep -Ei 'dependency failed|is unhealthy|exited with code|failed to start|error response|permission denied|no such (file|container|volume|network)' "$log" 2>/dev/null | tail -n 15 || true)"
    if [[ -n "$hits" ]]; then
        printf '%s\n' "$hits" | sed 's/^/  /' >&2
    else
        warn "Output compose không có dòng lỗi nhận diện được — 15 dòng cuối:"
        tail -n 15 "$log" 2>/dev/null | sed 's/^/  /' >&2 || true
    fi
    info "Trạng thái từng dịch vụ ngay sau khi up fail:"
    stack_state_summary
}

# DEPLOY-FIX-2212: khi up/health fail phải tự in chẩn đoán giới hạn
# (ps, log đuôi, health/restart/OOM của api, top/stats, trạng thái
# chờ của Postgres) thay vì một dòng "Up stack thất bại" mù như
# 22/12. Không in env, không in query text (chỉ state/wait/duration).
dump_diagnostics() {
    sect "Chẩn đoán khi thất bại (giới hạn, không chứa bí mật)"
    stack_state_summary
    dc ps -a || true
    local svc
    for svc in api realtime migrate worker web frontend nginx; do
        info "── logs $svc (tail 80) ──"
        dc logs --no-color --timestamps --tail=80 "$svc" 2>&1 || true
    done
    docker inspect --format 'api: RestartCount={{.RestartCount}} OOMKilled={{.State.OOMKilled}} ExitCode={{.State.ExitCode}} Health={{json .State.Health}}' mer-cms-api 2>/dev/null || true
    docker inspect --format 'migrate: ExitCode={{.State.ExitCode}} Error={{.State.Error}}' mer-cms-migrate 2>/dev/null || true
    docker top mer-cms-api 2>/dev/null || true
    docker stats --no-stream mer-cms-api mer-cms-worker mer-cms-web mer-cms-frontend mer-cms-db 2>/dev/null || true
    dc exec -T db psql -U "$PG_USER" -d "$PG_DB" -Atc \
      "select pid, state, coalesce(wait_event_type,'-'), coalesce(wait_event,'-'), round(extract(epoch from now()-query_start))||'s', application_name from pg_stat_activity where datname=current_database() and pid<>pg_backend_pid() order by query_start" \
      2>/dev/null || true
}

# Chạy một lệnh up, bắt output để trích lỗi khi fail; fail thì in tóm
# tắt nêu tên dịch vụ + chẩn đoán rồi mới die. Marker deploy không
# được ghi ở đường fail nên lần update sau tự retry.
#
# UP_CONVERGE=1 (chỉ đặt cho up TOÀN BỘ stack): `compose up -d` fail
# không đồng nghĩa stack hỏng — nginx depends_on api/web/frontend
# service_healthy, nên một verdict unhealthy thoáng qua lúc cold
# start (web render ISR / frontend /login chậm dưới CPU cap) làm cả
# lệnh up trả non-zero dù api healthy, migrate ExitCode=0 và mọi
# container sau đó tự hồi phục. Khi đó chờ healthy rồi up hội tụ lại
# đúng 1 lần (up là idempotent: chỉ tạo/bật phần còn thiếu, vd nginx
# chưa được start). Marker vẫn chỉ ghi sau health 2 lớp đạt ở caller
# — retry này không ghi marker giả. Migrate fail thật thì không retry.
up_or_die() {
    local label="$1"; shift
    local converge="${UP_CONVERGE:-0}"; UP_CONVERGE=0
    local max_attempts=1 attempt=1 log=""
    [[ "$converge" == "1" ]] && max_attempts=2
    log="$(mktemp "${TMPDIR:-/tmp}/mer-up.XXXXXX" 2>/dev/null || printf '/tmp/mer-up.%s' "$$")"
    while (( attempt <= max_attempts )); do
        if "$@" 2>&1 | tee "$log"; then
            rm -f "$log"
            (( attempt > 1 )) && ok "Up hội tụ thành công ở lần thử $attempt: $label"
            return 0
        fi
        up_failure_summary "$log"
        if (( attempt >= max_attempts )); then
            break
        fi
        if migrate_failed; then
            warn "migrate exited với ExitCode != 0 — gate service_completed_successfully fail thật, không retry up hội tụ."
            break
        fi
        warn "Up lần $attempt fail nhưng migrate không fail — có thể là gate healthy thoáng qua lúc cold start. Chờ dịch vụ healthy (tối đa ${MER_UP_RETRY_WAIT_S:-180}s) rồi up hội tụ lại 1 lần..."
        wait_healthy "${MER_UP_RETRY_WAIT_S:-180}" || true
        info ">> Up hội tụ lại (lần $((attempt + 1))/$max_attempts): $label"
        attempt=$((attempt + 1))
    done
    rm -f "$log"
    dump_diagnostics
    die "Up thất bại: $label (dịch vụ/gate fail + chẩn đoán ở trên; marker deploy KHÔNG được ghi, chạy lại update sẽ retry)"
}

# Health 2 lớp có retry ngắn: ngay sau up, nginx vừa reload/web vừa
# ấm ISR có thể trả 502/000 vài giây dù stack khoẻ — một lần curl
# fail không được kết luận update hỏng (và chặn marker) oan. Chỉ die
# sau MER_HEALTH_ATTEMPTS lần (mặc định 3, cách nhau 10s) vẫn fail;
# marker chỉ ghi khi một lần kiểm tra đạt trọn vẹn.
health_or_die() {
    local msg="$1" attempts="${MER_HEALTH_ATTEMPTS:-3}" delay="${MER_HEALTH_RETRY_S:-10}" i=1
    while (( i <= attempts )); do
        if cmd_health; then
            return 0
        fi
        if (( i < attempts )); then
            warn "Kiểm tra sức khoẻ lần $i/$attempts chưa đạt — chờ ${delay}s rồi kiểm tra lại (stack có thể đang ấm lên sau up)."
            sleep "$delay"
        fi
        i=$((i + 1))
    done
    dump_diagnostics
    die "$msg"
}

# --------------------------------------------------------------------------
# 4. Kiểm tra .env (dùng cho status + preflight) — chỉ tên khoá, không giá trị
# --------------------------------------------------------------------------
ENV_PROBLEMS=0
env_sanity() {
    local quiet="${1:-0}"
    ENV_PROBLEMS=0
    if [[ ! -f "$ENV_FILE" ]]; then
        err ".env: KHÔNG TỒN TẠI — tạo từ .env.production.example rồi điền giá trị thật."
        ENV_PROBLEMS=$((ENV_PROBLEMS + 1))
        return 0
    fi
    local key
    # Chỉ khoá thật sự chặn stack production mới là bắt buộc: SSL_EMAIL
    # không còn được compose/certbot đọc (chứng chỉ do gateway aaPanel
    # giữ), PGADMIN_DEFAULT_PASSWORD chỉ dùng khi bật profile "admin"
    # (rỗng = pgAdmin tự từ chối khởi động, fail-closed, bind 127.0.0.1).
    # Bắt buộc hai khoá này từng chặn oan cả update khi .env cũ thiếu.
    for key in DOMAIN POSTGRES_PASSWORD; do
        if ! env_present "$key"; then
            err ".env: thiếu khoá bắt buộc $key (hoặc đang để trống)"
            ENV_PROBLEMS=$((ENV_PROBLEMS + 1))
        fi
    done
    # Mật khẩu còn nguyên giá trị mẫu của file example = chưa cấu hình
    case "$(env_get POSTGRES_PASSWORD)" in
        CHANGE_ME*) err ".env: POSTGRES_PASSWORD vẫn là giá trị mẫu CHANGE_ME"; ENV_PROBLEMS=$((ENV_PROBLEMS + 1)) ;;
    esac
    if ! env_present PGADMIN_DEFAULT_PASSWORD; then
        warn ".env: PGADMIN_DEFAULT_PASSWORD trống — chỉ ảnh hưởng khi bật profile admin (pgAdmin sẽ không khởi động), không chặn deploy."
    else
        case "$(env_get PGADMIN_DEFAULT_PASSWORD)" in
            CHANGE_ME*) warn ".env: PGADMIN_DEFAULT_PASSWORD vẫn là giá trị mẫu CHANGE_ME — đổi trước khi bật profile admin." ;;
        esac
    fi
    if ! env_present SSL_EMAIL; then
        warn ".env: SSL_EMAIL trống — không chặn deploy (gateway giữ chứng chỉ); điền khi cần certbot riêng."
    fi
    # Khoá mã hoá 32 byte (MFA/webhook/payment credentials): deploy VPS
    # (preflight) tự sinh khi thiếu/rỗng/CHANGE_ME qua
    # ensure_encryption_secret_keys — không bao giờ xoay/ghi đè khoá đang
    # dùng (xoay = mất khả năng giải mã dữ liệu cũ). env_sanity là
    # chỉ-đọc (status/health/pilot-check) nên ở đây chỉ báo TÊN khoá
    # thiếu/hỏng định dạng, không in giá trị, không tự ghi .env.
    local sk sv
    for sk in MER_MFA_SECRET_KEY MER_WEBHOOK_SECRET_KEY MER_PAYMENTS_SECRET_KEY; do
        sv="$(env_get "$sk")"
        if [[ -z "$sv" ]]; then
            warn ".env: $sk thiếu/rỗng — tính năng liên quan sẽ từ chối ở production (fail-closed). Deploy VPS (./menu.sh vps auto) sẽ tự sinh khi thiếu; hoặc sinh tay: openssl rand -base64 32"
        elif [[ "$sv" == CHANGE_ME* ]]; then
            warn ".env: $sk vẫn là giá trị mẫu CHANGE_ME — deploy VPS sẽ tự sinh khoá thật thay thế; hoặc thay tay bằng khoá 32 byte (openssl rand -base64 32)."
        elif [[ ! "$sv" =~ ^[0-9a-fA-F]{64}$ && ! "$sv" =~ ^[A-Za-z0-9+/]{43}=$ ]]; then
            warn ".env: $sk có mặt nhưng không đúng định dạng 32 byte (hex 64 ký tự hoặc base64 44 ký tự) — kiểm tra lại, KHÔNG tự xoay nếu đã dùng để mã hoá dữ liệu."
        fi
    done
    [[ "$quiet" == "1" ]] && return 0
    # Các cảnh báo không chặn deploy nhưng ảnh hưởng vận hành:
    if grep -Eq '^[[:space:]]*NEXT_PUBLIC_BASE_PATH=.+' "$ENV_FILE"; then
        warn ".env: còn dòng NEXT_PUBLIC_BASE_PATH có giá trị — admin đã bỏ basePath, hãy xoá dòng này rồi build lại frontend."
    fi
    if ! env_present NEXT_PUBLIC_MER_ORG_ID; then
        warn ".env: NEXT_PUBLIC_MER_ORG_ID đang trống — trang admin sẽ báo 'Chưa cấu hình tổ chức'. Chạy: $0 bootstrap"
    fi
    local n=0 k
    for k in BOOTSTRAP_ORG_NAME BOOTSTRAP_ORG_SLUG BOOTSTRAP_ADMIN_NAME BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD BOOTSTRAP_PACKAGE_TIER; do
        env_present "$k" && n=$((n + 1))
    done
    info "  BOOTSTRAP_*: đã điền $n/6 khoá (chỉ đếm, không hiển thị giá trị)"
    local perm
    perm="$(stat -c '%a' "$ENV_FILE" 2>/dev/null || stat -f '%Lp' "$ENV_FILE" 2>/dev/null || echo '?')"
    if [[ "$perm" != "600" ]]; then
        warn ".env: quyền file đang là $perm — nên chmod 600 .env vì file chứa mật khẩu."
    fi
    return 0
}

# --------------------------------------------------------------------------
# 5. Git an toàn — fetch + ff-only, cây bẩn là dừng. KHÔNG stash/reset.
# --------------------------------------------------------------------------
git_dirty_tracked() { [[ -n "$(git status --porcelain --untracked-files=no 2>/dev/null)" ]]; }
git_untracked()     { git status --porcelain --untracked-files=normal 2>/dev/null | grep -c '^??' || true; }

# safe_pull: kéo code mới nhất của $DEPLOY_BRANCH.
# Đặt biến toàn cục: PULL_CHANGED (0/1), PULL_OLD, PULL_NEW, PULL_FILES (ds file đổi)
PULL_CHANGED=0; PULL_OLD=""; PULL_NEW=""; PULL_FILES=""
safe_pull() {
    git rev-parse --git-dir >/dev/null 2>&1 || die "Thư mục dự án không phải git working tree."
    local branch
    branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
    [[ "$branch" == "$DEPLOY_BRANCH" ]] || die "Đang ở nhánh '$branch', không phải nhánh deploy '$DEPLOY_BRANCH'. Dừng để tránh kéo nhầm code."
    if git_dirty_tracked; then
        err "Cây thư mục có thay đổi CHƯA COMMIT (file tracked):"
        git status --porcelain --untracked-files=no | sed 's/^/    /' >&2
        die "Dừng. Script KHÔNG tự stash/reset — hãy commit hoặc tự xử lý các thay đổi trên rồi chạy lại."
    fi
    local nu
    nu="$(git_untracked)"
    [[ "$nu" != "0" ]] && warn "Có $nu file untracked (không ảnh hưởng pull ff-only, script không đụng vào chúng)."
    info ">> git fetch origin $DEPLOY_BRANCH ..."
    git fetch --quiet origin "$DEPLOY_BRANCH" || die "git fetch thất bại (mạng/ quyền truy cập remote?). Không thay đổi gì thêm."
    PULL_OLD="$(git rev-parse HEAD)"
    PULL_NEW="$(git rev-parse "origin/$DEPLOY_BRANCH")"
    if [[ "$PULL_OLD" == "$PULL_NEW" ]]; then
        PULL_CHANGED=0; PULL_FILES=""
        ok "Code đã ở bản mới nhất ($DEPLOY_BRANCH @ ${PULL_OLD:0:8})."
        return 0
    fi
    if ! git merge-base --is-ancestor "$PULL_OLD" "$PULL_NEW"; then
        die "Lịch sử git đã PHÂN KỲ (local $PULL_OLD không phải tổ tiên của origin/$DEPLOY_BRANCH). Dừng — cần người xem xét thủ công, script không tự merge/reset."
    fi
    PULL_FILES="$(git diff --name-only "$PULL_OLD" "$PULL_NEW")"
    git merge --ff-only "origin/$DEPLOY_BRANCH" >/dev/null || die "git merge --ff-only thất bại. Không thay đổi trạng thái container nào."
    PULL_CHANGED=1
    ok "Đã kéo code: ${PULL_OLD:0:8} -> ${PULL_NEW:0:8} ($(printf '%s\n' "$PULL_FILES" | grep -c . || true) file thay đổi)"
}

# deployed_revision: in SHA đầy đủ trong marker nếu marker tồn tại và
# trỏ tới một commit có thật trong repo; ngược lại in rỗng (thiếu marker,
# nội dung hỏng, hoặc SHA không còn trong lịch sử). Không tự sửa marker.
deployed_revision() {
    local rev=""
    [[ -f "$DEPLOYED_REVISION_FILE" ]] || { printf ''; return 0; }
    rev="$(head -n 1 "$DEPLOYED_REVISION_FILE" 2>/dev/null | tr -d '[:space:]')"
    [[ "$rev" =~ ^[0-9a-fA-F]{7,64}$ ]] || { printf ''; return 0; }
    git rev-parse --verify --quiet "${rev}^{commit}" 2>/dev/null || printf ''
}

# write_deployed_revision: ghi HEAD hiện tại vào marker. CHỈ gọi sau khi
# build + up + kiểm tra sức khoẻ đã đạt toàn bộ — marker là bằng chứng
# "container đang chạy đúng bản code này", ghi sớm sẽ làm lần update sau
# bỏ qua build oan. Ghi qua file tạm + mv để không để lại marker cụt nếu
# bị ngắt giữa chừng. Ghi thất bại chỉ cảnh báo: deploy đã xong, lần
# update sau sẽ build lại một lần cho chắc.
write_deployed_revision() {
    local head tmp
    head="$(git rev-parse HEAD 2>/dev/null || true)"
    [[ -n "$head" ]] || { warn "Không đọc được HEAD để ghi marker deploy — lần update sau sẽ build lại để đồng bộ."; return 0; }
    tmp="${DEPLOYED_REVISION_FILE}.tmp.$$"
    if printf '%s\n' "$head" > "$tmp" && mv -f "$tmp" "$DEPLOYED_REVISION_FILE"; then
        ok "Đã ghi marker deploy: container đang chạy bản ${head:0:8}."
    else
        rm -f "$tmp"
        warn "Không ghi được marker deploy ($DEPLOYED_REVISION_FILE) — lần update sau sẽ build lại để đồng bộ."
    fi
}

# Ánh xạ file thay đổi -> dịch vụ cần build/tạo lại.
# In ra danh sách dịch vụ, mỗi dòng 1 tên, đã khử trùng lặp.
services_for_changes() {
    local files="$1" f
    printf '%s\n' "$files" | while IFS= read -r f; do
        [[ -z "$f" ]] && continue
        case "$f" in
            frontend/*) echo frontend ;;
            # Storefront-only inputs: rebuild web, leave the backend alone.
            apps/web/*|packages/ui/*|packages/api-client/*|packages/i18n/*)
                echo web ;;
            # Shared build inputs: both images.
            infra/docker/*|package.json|pnpm-lock.yaml|pnpm-workspace.yaml|tsconfig.json|tsconfig.*.json)
                echo api; echo realtime; echo worker; echo web ;;
            # Backend inputs (incl. migrations/seed, which ship in the
            # api image): no tsc/Next build needed for these.
            apps/*|packages/*|database/*|seed-data/*)
                echo api; echo realtime; echo worker ;;
            infra/nginx/*) echo nginx ;;
            infra/certbot/*) echo certbot ;;
            infra/docs-site/*) echo docs ;;
            infra/postgres/*) echo db ;;
            compose.yaml|compose.prod.yaml|compose.db-access.yaml) echo __ALL__ ;;
            *) : ;;  # docs/, infra/scripts/, scripts/, *.md... không ảnh hưởng container
        esac
    done | sort -u
}

is_buildable() { local s; for s in "${BUILDABLE_SERVICES[@]}"; do [[ "$s" == "$1" ]] && return 0; done; return 1; }

# --- Smart reuse theo fingerprint từng service (011-016) -------------
# Peter: service nào thật sự đổi mới build/recreate, còn lại giữ nguyên
# tái sử dụng; chỉ ép --force/MER_FORCE_REBUILD=1 mới làm lại từ đầu.
service_input_paths() {
    case "$1" in
        api|realtime|worker) printf '%s\n' apps/api packages database seed-data infra/docker package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ;;
        web) printf '%s\n' apps/web packages/ui packages/api-client packages/i18n infra/docker package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.json ;;
        frontend) printf '%s\n' frontend infra/docker package.json pnpm-lock.yaml pnpm-workspace.yaml ;;
        nginx) printf '%s\n' infra/nginx ;;
        certbot) printf '%s\n' infra/certbot ;;
        db) printf '%s\n' infra/postgres ;;
        *) printf '%s\n' infra ;;
    esac
}
# Hash khối định nghĩa service trong compose.yaml+compose.prod.yaml tại
# rev: compose đổi chỗ khác không kéo service này recreate oan.
compose_service_hash() {
    local svc="$1" rev="${2:-HEAD}"
    MER_SVC="$svc" MER_REV="$rev" python3 - <<'PYEOF' 2>/dev/null || printf 'nohash'
import hashlib, os, subprocess
svc, rev = os.environ["MER_SVC"], os.environ["MER_REV"]
out = []
for f in ("compose.yaml", "compose.prod.yaml"):
    try:
        text = subprocess.run(["git", "show", f"{rev}:{f}"], capture_output=True, text=True, check=True).stdout
    except Exception:
        continue
    capture = False
    for line in text.splitlines():
        if line.startswith(f"  {svc}:"):
            capture = True; out.append(line); continue
        if capture:
            if line and not line.startswith("    ") and not line.startswith("\t"):
                break
            out.append(line)
print(hashlib.sha256("\n".join(out).encode()).hexdigest()[:16])
PYEOF
}
# Hash TOÀN BỘ file .env (034): compose interpolate environment của
# api/realtime/worker/web/frontend/nginx/certbot từ .env, nên .env đổi
# mà fingerprint không đổi thì smart deploy reuse container với env cũ
# (đổi secret/domain/cổng không có hiệu lực mà báo khoẻ). Chỉ lưu hash
# rút gọn của cả file — không bao giờ ghi/in giá trị từng khoá. db loại
# trừ: POSTGRES_PASSWORD chỉ áp dụng khi init volume rỗng, recreate db
# vì .env đổi không đổi được mật khẩu trong volume mà chỉ gây downtime.
env_file_hash() {
    if [[ -f "$ENV_FILE" ]]; then sha256sum "$ENV_FILE" 2>/dev/null | cut -c1-16
    else printf 'noenv'; fi
}
service_fingerprint() {
    local svc="$1" rev="${2:-HEAD}" paths=() p
    while IFS= read -r p; do paths+=("$p"); done < <(service_input_paths "$svc")
    {
        git ls-tree -r "$rev" -- "${paths[@]}" 2>/dev/null
        printf 'compose:%s\n' "$(compose_service_hash "$svc" "$rev")"
        [[ "$svc" == "db" ]] || printf 'env:%s\n' "$(env_file_hash)"
        if [[ "$svc" == "web" || "$svc" == "frontend" ]]; then
            printf 'arg:NEXT_PUBLIC_SITE_URL=%s\n' "$(env_get NEXT_PUBLIC_SITE_URL)"
            printf 'arg:NEXT_PUBLIC_GA_MEASUREMENT_ID=%s\n' "$(env_get NEXT_PUBLIC_GA_MEASUREMENT_ID)"
            printf 'arg:NEXT_PUBLIC_GTM_ID=%s\n' "$(env_get NEXT_PUBLIC_GTM_ID)"
        fi
    } | sha256sum | cut -c1-16
}
# 011-018: fingerprint chỉ là bằng chứng khi kèm image ID của container
# đã thật sự chạy bản đó (định dạng svc=fp:imageID). File cũ chỉ có fp
# (011-016 ghi cho mọi service sau health kể cả service không rebuild)
# KHÔNG chứng minh được container chứa code đó -> phải rebuild một lần.
stored_fingerprint() {
    [[ -f "$SERVICE_FINGERPRINT_FILE" ]] || { printf ''; return 0; }
    awk -F= -v s="$1" '$1==s {split($2,a,":"); print a[1]}' "$SERVICE_FINGERPRINT_FILE" | head -n1
}
stored_image_id() {
    [[ -f "$SERVICE_FINGERPRINT_FILE" ]] || { printf ''; return 0; }
    awk -F= -v s="$1" '$1==s {i=index($2,":"); print (i ? substr($2,i+1) : "")}' "$SERVICE_FINGERPRINT_FILE" | head -n1
}
container_image_id() {
    docker inspect --format '{{.Image}}' "mer-cms-$1" 2>/dev/null || printf ''
}
container_id() {
    docker inspect --format '{{.Id}}' "mer-cms-$1" 2>/dev/null || printf ''
}
container_started_at() {
    docker inspect --format '{{.State.StartedAt}}' "mer-cms-$1" 2>/dev/null || printf ''
}
# Image tag mà compose gán cho service (để đối chiếu container sau
# rebuild có thật sự chạy image vừa build, không phải image cũ).
service_image_tag() {
    case "$1" in
        api|realtime|worker|migrate) printf 'mer-cms-app:latest' ;;
        web) printf 'mer-cms-web:latest' ;;
        frontend) [[ "$MER_ENV" == "local" ]] && printf 'mer-cms-frontend:local' || printf 'mer-cms-frontend:latest' ;;
        db) printf 'postgres:16.11-bookworm' ;;
        nginx) printf 'nginx:1.27-alpine' ;;
        certbot) printf 'certbot/certbot:v3.1.0' ;;
        *) printf '' ;;
    esac
}
tag_image_id() {
    local tag; tag="$(service_image_tag "$1")"
    [[ -n "$tag" ]] || { printf ''; return 0; }
    docker image inspect --format '{{.Id}}' "$tag" 2>/dev/null || printf ''
}
short_id() { local v="${1#sha256:}"; printf '%s' "${v:0:12}"; }
# 011-020: chỉ ghi fingerprint+bằng chứng image cho service đã được
# chứng minh trong lần chạy này (reuse có proof, hoặc vừa rebuild/
# create xong + health đạt). Service chưa chứng minh giữ nguyên dòng
# cũ (hoặc không ghi) — không bao giờ "bless" container cũ thành bản
# mới trên đường no-op/marker khớp.
PLAN_PROVEN=""
# PLAN_ROWS: mỗi dòng "svc|action|fp_truoc|fp_sau|container_truoc|image_truoc"
# chụp tại smart_plan để verify_plan_proof đối chiếu SAU health (034).
PLAN_ROWS=""
write_service_fingerprints() {
    # Không có kế hoạch đã chứng minh thì KHÔNG ghi đè/bless service nào
    # (034: bản cũ coi PLAN_PROVEN rỗng = chứng minh tất cả).
    if [[ -z "$PLAN_PROVEN" ]]; then
        warn "Fingerprint: không có kế hoạch đã chứng minh trong lần chạy này — giữ nguyên file bằng chứng cũ."
        return 1
    fi
    local tmp="${SERVICE_FINGERPRINT_FILE}.tmp.$$" svc old img
    : > "$tmp" || { warn "Không ghi được fingerprint service — lần sau có thể build thừa."; return 1; }
    for svc in "${CORE_SERVICES[@]}"; do
        [[ "$svc" == "migrate" ]] && continue
        if [[ $'\n'"$PLAN_PROVEN"$'\n' == *$'\n'"$svc"$'\n'* ]]; then
            img="$(container_image_id "$svc")"
            if [[ -z "$img" ]]; then
                warn "Fingerprint $svc: container không có image ID để làm bằng chứng — KHÔNG ghi file fingerprint mới."
                rm -f "$tmp"; return 1
            fi
            printf '%s=%s:%s\n' "$svc" "$(service_fingerprint "$svc")" "$img" >> "$tmp"
        else
            old="$(grep -E "^${svc}=" "$SERVICE_FINGERPRINT_FILE" 2>/dev/null | head -n1 || true)"
            [[ -n "$old" ]] && printf '%s\n' "$old" >> "$tmp"
            warn "Fingerprint $svc: chưa chứng minh trong lần này — giữ bằng chứng cũ, lần sau sẽ kiểm tra/build lại."
        fi
    done
    if ! mv -f "$tmp" "$SERVICE_FINGERPRINT_FILE"; then
        rm -f "$tmp"
        warn "Không ghi được $SERVICE_FINGERPRINT_FILE — bằng chứng cũ giữ nguyên."
        return 1
    fi
    return 0
}
# verify_plan_proof (034): bằng chứng SAU deploy, chạy sau health đạt,
# TRƯỚC khi ghi fingerprint/marker. reuse phải là đúng container+image
# cũ; rebuild/recreate phải là container MỚI chạy đúng image tag hiện
# tại; create phải có container đang chạy. Mâu thuẫn = fail-closed:
# không ghi bằng chứng, lần update sau tự làm lại phần chưa chứng minh.
verify_plan_proof() {
    [[ -n "$PLAN_ROWS" ]] || { warn "Bằng chứng deploy: không có kế hoạch để đối chiếu."; return 1; }
    local svc action fp_old fp_new cid_old img_old cid_new img_new tag_img state verdict fails=0
    sect "Bằng chứng sau deploy (kế hoạch vs container/image thật)"
    printf '  %-10s %-9s %-20s %-27s %-27s %s\n' "SERVICE" "HÀNH ĐỘNG" "FINGERPRINT" "CONTAINER" "IMAGE" "KẾT LUẬN"
    while IFS='|' read -r svc action fp_old fp_new cid_old img_old; do
        [[ -n "$svc" ]] || continue
        cid_new="$(container_id "$svc")"; img_new="$(container_image_id "$svc")"
        state="$(container_state "$svc")"; tag_img="$(tag_image_id "$svc")"
        verdict="OK"
        case "$state" in
            running|running/healthy|running/starting) : ;;
            *) verdict="FAIL container state=${state:-thiếu}" ;;
        esac
        if [[ "$verdict" == "OK" ]]; then
            case "$action" in
                reuse)
                    [[ "$cid_new" == "$cid_old" && "$img_new" == "$img_old" ]] \
                        || verdict="FAIL reuse nhưng container/image đã đổi" ;;
                create)
                    if [[ -z "$cid_new" ]]; then verdict="FAIL create nhưng không có container"
                    elif [[ -n "$cid_old" && "$cid_new" == "$cid_old" ]]; then verdict="FAIL create nhưng container cũ (exited) vẫn nguyên"; fi ;;
                rebuild|recreate)
                    if [[ -n "$cid_old" && "$cid_new" == "$cid_old" ]]; then
                        verdict="FAIL $action nhưng container cũ vẫn nguyên (chưa recreate)"
                    elif is_buildable "$svc" && [[ -n "$tag_img" && "$img_new" != "$tag_img" ]]; then
                        verdict="FAIL container không chạy image tag $(service_image_tag "$svc")"
                    fi ;;
            esac
        fi
        [[ "$verdict" == FAIL* ]] && fails=$((fails + 1))
        printf '  %-10s %-9s %-20s %-27s %-27s %s (started %s)\n' \
            "$svc" "$action" "${fp_old:-none}->${fp_new}" \
            "$(short_id "$cid_old")->$(short_id "$cid_new")" \
            "$(short_id "$img_old")->$(short_id "$img_new")" \
            "$verdict" "$(container_started_at "$svc")"
    done <<< "$PLAN_ROWS"
    if (( fails > 0 )); then
        err "Bằng chứng deploy KHÔNG khớp kế hoạch ở $fails service — KHÔNG ghi fingerprint/marker. Chạy lại update để làm lại phần chưa chứng minh."
        return 1
    fi
    ok "Bằng chứng deploy khớp kế hoạch cho mọi service trong kế hoạch."
    return 0
}
# record_deploy_proof [marker|nomarker]: verify -> fingerprint ->
# marker. Marker chỉ ghi khi fingerprint ghi thành công; verify fail
# là die (health xanh của stack cũ không được tính là deploy xong).
record_deploy_proof() {
    verify_plan_proof || die "Deploy dừng ở bước bằng chứng: container/image thật không khớp kế hoạch (xem bảng trên). Marker/fingerprint KHÔNG ghi — chạy lại update."
    if write_service_fingerprints; then
        [[ "${1:-marker}" == "marker" ]] && write_deployed_revision
    else
        warn "Health đã đạt nhưng không ghi được fingerprint — KHÔNG ghi marker deploy; lần update sau sẽ kiểm chứng/build lại phần chưa có bằng chứng."
    fi
}
# smart_plan <affected: danh sách dòng|__ALL__|rỗng>: in bảng kế hoạch,
# đặt PLAN_BUILD/PLAN_RECREATE/PLAN_NGINX. Fingerprint khớp + container
# đang chạy -> reuse (không build, không recreate) kể cả khi diff chạm
# path (vd sửa rồi revert). Thiếu container -> tạo. Force -> tất cả.
PLAN_BUILD=""; PLAN_RECREATE=""; PLAN_NGINX=0; PLAN_PROVEN=""; PLAN_ROWS=""
smart_plan() {
    local affected="$1" svc state fp stored stored_img img action reason
    PLAN_BUILD=""; PLAN_RECREATE=""; PLAN_NGINX=0; PLAN_PROVEN=""; PLAN_ROWS=""
    sect "Kế hoạch thông minh theo service (reuse = giữ nguyên container/image)"
    printf '  %-10s %-10s %s\n' "SERVICE" "HÀNH ĐỘNG" "LÝ DO"
    for svc in "${CORE_SERVICES[@]}"; do
        [[ "$svc" == "migrate" ]] && continue
        state="$(container_state "$svc")"
        fp="$(service_fingerprint "$svc")"
        stored="$(stored_fingerprint "$svc")"
        stored_img="$(stored_image_id "$svc")"
        img="$(container_image_id "$svc")"
        if [[ "$FORCE_REBUILD" == "1" ]]; then
            action="rebuild"; reason="ép --force (làm lại từ đầu)"
        elif [[ -z "$state" || "$state" == exited* || "$state" == dead* || "$state" == created* ]]; then
            action="create"; reason="container thiếu/không chạy ($state)"
        elif [[ -n "$stored" && "$stored" == "$fp" && -n "$stored_img" && "$stored_img" == "$img" ]]; then
            action="reuse"; reason="fingerprint + image khớp ($fp)"
        elif [[ -n "$stored" && "$stored" == "$fp" ]]; then
            action="rebuild"; reason="fingerprint khớp nhưng image container không có bằng chứng (${stored_img:-chưa ghi} != ${img:-không rõ}) — build lại để chứng minh"
        elif [[ "$affected" == *__ALL__* || $'\n'"$affected"$'\n' == *$'\n'"$svc"$'\n'* ]]; then
            action="rebuild"; reason="đầu vào thay đổi (fingerprint ${stored:-chưa có} -> $fp)"
        elif [[ -n "$stored" && "$stored" != "$fp" ]]; then
            action="rebuild"; reason="fingerprint lệch ${stored} -> $fp (compose/env)"
        elif [[ -z "$stored" ]]; then
            action="rebuild"; reason="chưa có fingerprint đã deploy (đồng bộ lần đầu)"
        else
            action="reuse"; reason="không bị ảnh hưởng bởi diff"
        fi
        # Service không build (db/nginx/certbot): hành động thật là
        # recreate, gọi đúng tên để bằng chứng sau deploy không nói dối.
        if [[ "$action" == "rebuild" ]] && ! is_buildable "$svc"; then action="recreate"; fi
        printf '  %-10s %-10s %s\n' "$svc" "$action" "$reason"
        # Mọi service trong kế hoạch đều được chứng minh sau khi
        # apply_plan + health đạt (reuse có proof hoặc vừa làm lại).
        # Chụp trạng thái trước để verify_plan_proof đối chiếu sau
        # health (034): reuse phải nguyên container/image, rebuild/
        # recreate phải container mới + đúng image tag.
        PLAN_ROWS+="$svc|$action|${stored:-}|$fp|$(container_id "$svc")|$img"$'\n'
        PLAN_PROVEN+="$svc"$'\n' 
        if [[ "$action" != "reuse" ]]; then
            if [[ "$svc" == "nginx" ]]; then PLAN_NGINX=1
            elif is_buildable "$svc"; then PLAN_BUILD+="$svc"$'\n'
            else PLAN_RECREATE+="$svc"$'\n'; fi
        fi
    done
}
# apply_plan: build đúng service đổi (BuildKit cache; --no-cache khi
# force), migrate một lần nếu backend/web đổi, up --no-deps đúng phần
# đổi; plain service recreate --no-deps. Reuse: không gọi docker nào.
apply_plan() {
    local build_list=() plain_list=() s
    while IFS= read -r s; do [[ -n "$s" ]] && build_list+=("$s"); done <<< "$PLAN_BUILD"
    while IFS= read -r s; do [[ -n "$s" ]] && plain_list+=("$s"); done <<< "$PLAN_RECREATE"
    if (( ${#build_list[@]} > 0 )); then
        if [[ "$FORCE_REBUILD" == "1" ]]; then
            info ">> Build --no-cache (ép làm lại): ${build_list[*]}"
            dc build --no-cache "${build_list[@]}" || die "Build thất bại: ${build_list[*]}"
        else
            info ">> Build (cache): ${build_list[*]}"
            dc build "${build_list[@]}" || die "Build thất bại: ${build_list[*]}"
        fi
        local b
        for b in "${build_list[@]}"; do
            if [[ "$b" == "api" || "$b" == "worker" || "$b" == "web" || "$b" == "realtime" ]]; then
                info ">> Chạy migrate (one-shot) bằng image mới..."
                dc run --rm migrate || die "Migrate thất bại — KHÔNG up dịch vụ mới."
                break
            fi
        done
        info ">> Up --no-deps: ${build_list[*]}"
        # Luôn force-recreate phần vừa build: image tag :latest đổi
        # nhưng compose có thể coi container "không đổi" và giữ
        # container cũ (011-018: web 7 giờ tuổi, thiếu GTM).
        up_or_die "${build_list[*]}" dc up -d --no-deps --force-recreate "${build_list[@]}"
    fi
    if (( ${#plain_list[@]} > 0 )); then
        info ">> Tạo lại --no-deps (không build): ${plain_list[*]}"
        up_or_die "tạo lại ${plain_list[*]}" dc up -d --no-deps --force-recreate "${plain_list[@]}"
    fi
    if (( ${#build_list[@]} == 0 && ${#plain_list[@]} == 0 )); then
        ok "Không service nào cần build/recreate — tái sử dụng toàn bộ container hiện tại."
    fi
}
# nginx chỉ recreate khi kế hoạch nói đổi/thiếu/force; fingerprint
# template+compose khớp thì giữ nguyên (011-016).
maybe_recreate_nginx() {
    if (( PLAN_NGINX == 1 )); then recreate_nginx
    else ok "nginx: fingerprint không đổi — giữ nguyên container (không recreate)."; fi
}


# Chờ các dịch vụ lõi khoẻ (tối đa ~$1 giây): db/api/web/frontend/
# worker phải running/healthy, nginx/certbot (không healthcheck) chỉ
# cần running. migrate là one-shot nên không chờ ở đây.
#
# KHÔNG bỏ cuộc ngay khi thấy unhealthy/restarting: verdict unhealthy
# lúc cold start (probe render chậm dưới CPU cap) thường tự hồi phục
# khi tải giảm/ISR ấm, và healthcheck vẫn tiếp tục chạy để lật lại
# healthy. Bản cũ return ngay ở unhealthy đầu tiên rồi cmd_health
# chạy tức thì -> kết luận update hỏng oan. Chỉ exited/dead bền vững
# (3 lần poll liên tiếp) mới dừng sớm; hết giờ thì nêu rõ dịch vụ +
# trạng thái chưa đạt. Container chưa tạo không chặn (stack từng
# phần khi rebuild 1 dịch vụ) — up hội tụ toàn stack sẽ tạo phần thiếu.
wait_healthy() {
    local timeout_s="${1:-180}" poll_s="${MER_WAIT_HEALTHY_POLL_S:-5}"
    local waited=0 svc state pending="" last_report="" dead_streak=0
    while (( waited <= timeout_s )); do
        pending=""
        for svc in db api realtime web frontend worker nginx certbot; do
            state="$(container_state "$svc")"
            case "$svc:$state" in
                *:running/healthy) : ;;
                nginx:running|certbot:running) : ;;
                *:) : ;;  # chưa tạo container -> không chặn
                *) pending+="$svc=$state " ;;
            esac
        done
        [[ -z "$pending" ]] && return 0
        if [[ "$pending" != "$last_report" ]]; then
            info "Đang chờ healthy: ${pending}(tối đa ${timeout_s}s)"
            last_report="$pending"
        fi
        if [[ "$pending" == *"=exited"* || "$pending" == *"=dead"* ]]; then
            dead_streak=$((dead_streak + 1))
            if (( dead_streak >= 3 )); then
                warn "Dịch vụ exited/dead bền vững: ${pending}— dừng chờ healthy."
                return 1
            fi
        else
            dead_streak=0
        fi
        (( waited >= timeout_s )) && break
        sleep "$poll_s"; waited=$((waited + poll_s))
    done
    warn "Hết thời gian chờ healthy (${timeout_s}s). Chưa đạt: ${pending}"
    return 1
}

# --------------------------------------------------------------------------
# 6. status — bảng tổng quan một màn hình
# --------------------------------------------------------------------------
cert_file_path() {
    local mp
    mp="$(docker volume inspect --format '{{.Mountpoint}}' "$LE_VOLUME" 2>/dev/null || true)"
    [[ -z "$mp" ]] && mp="/var/lib/docker/volumes/${LE_VOLUME}/_data"
    printf '%s/live/%s/fullchain.pem' "$mp" "$DOMAIN"
}

cmd_status() {
    require_docker
    sect "MER — trạng thái tổng quan"
    info "Thư mục: $PROJECT_DIR"

    sect "Git"
    local branch head ahead behind
    branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
    head="$(git rev-parse --short HEAD 2>/dev/null || echo '?')"
    ahead=0; behind=0
    if git rev-parse "origin/$DEPLOY_BRANCH" >/dev/null 2>&1; then
        read -r ahead behind <<< "$(git rev-list --left-right --count "HEAD...origin/$DEPLOY_BRANCH" 2>/dev/null || echo '0 0')"
    fi
    info "  Nhánh: $branch @ $head (so với origin/$DEPLOY_BRANCH theo lần fetch gần nhất: ahead $ahead, behind $behind)"
    local deployed; deployed="$(deployed_revision)"
    if [[ -z "$deployed" ]]; then
        warn "  Marker deploy: chưa có/không hợp lệ — lần update tới sẽ build lại để đồng bộ container với code."
    elif [[ "$deployed" == "$(git rev-parse HEAD 2>/dev/null || true)" ]]; then
        ok "  Marker deploy: container đang chạy đúng bản code hiện tại (${deployed:0:8})."
    else
        warn "  Marker deploy: container đang chạy bản ${deployed:0:8}, code trên đĩa đã khác — chạy update để đồng bộ."
    fi
    if git_dirty_tracked; then
        warn "  Cây thư mục có thay đổi chưa commit — deploy/update sẽ dừng ở preflight."
    else
        ok "  Cây thư mục sạch."
    fi

    sect "Containers (project mer-cms)"
    local svc state
    for svc in "${CORE_SERVICES[@]}" docs pgadmin; do
        state="$(container_state "$svc")"
        if [[ -z "$state" ]]; then
            printf '  %-10s %s\n' "$svc" "(chưa tạo)"
        elif [[ "$state" == *unhealthy* ]]; then
            printf '  %-10s %s%s%s\n' "$svc" "$C_ERR" "$state" "$C_OFF"
        else
            printf '  %-10s %s\n' "$svc" "$state"
        fi
    done

    sect "SSL (wildcard *.$DOMAIN)"
    local cf; cf="$(cert_file_path)"
    if [[ -r "$cf" ]]; then
        local end issuer days epoch now
        end="$(openssl x509 -noout -enddate -in "$cf" 2>/dev/null | cut -d= -f2 || true)"
        issuer="$(openssl x509 -noout -issuer -in "$cf" 2>/dev/null | sed 's/^issuer=//' || true)"
        if [[ -n "$end" ]]; then
            epoch="$(date -d "$end" +%s 2>/dev/null || echo 0)"; now="$(date +%s)"
            days=$(( (epoch - now) / 86400 ))
            if (( days < 0 )); then err "  Chứng chỉ ĐÃ HẾT HẠN ($end). Gia hạn ngay: $0 ssl renew"
            elif (( days <= 30 )); then warn "  Còn $days ngày (hết hạn $end) — nên gia hạn: $0 ssl renew"
            else ok "  Còn $days ngày (hết hạn $end)"; fi
            info "  Issuer: $issuer"
        else
            warn "  Không đọc được ngày hết hạn từ $cf"
        fi
    else
        warn "  Chưa đọc được file cert ($cf) — cert chưa cấp hoặc cần quyền root để đọc volume."
    fi

    sect "Disk"
    if [[ -d "$UPLOADS_DIR" ]]; then
        info "  Uploads ($UPLOADS_DIR): $(du -sh "$UPLOADS_DIR" 2>/dev/null | cut -f1 || echo '?')"
    else
        warn "  Thư mục uploads chưa tồn tại: $UPLOADS_DIR"
    fi
    local vol mp sz
    for vol in mer-cms_mer-db mer-cms_mer-letsencrypt mer-cms_mer-certbot-www mer-cms_mer-nginx-signal mer-cms_mer-nginx-cache mer-cms_mer-pgadmin; do
        mp="$(docker volume inspect --format '{{.Mountpoint}}' "$vol" 2>/dev/null || true)"
        if [[ -n "$mp" ]]; then
            sz="$(du -sh "$mp" 2>/dev/null | cut -f1 || echo 'n/a (cần root)')"
            info "  Volume $vol: $sz"
        fi
    done
    info "  Ổ đĩa ($PROJECT_DIR): $(df -h "$PROJECT_DIR" 2>/dev/null | awk 'NR==2 {print $4 " trống / " $2 " (" $5 " đã dùng)"}')"

    sect ".env"
    env_sanity 0
    if (( ENV_PROBLEMS > 0 )); then
        err "  Có $ENV_PROBLEMS vấn đề cấu hình ở trên."
    else
        ok "  Các khoá bắt buộc đều có mặt."
    fi
}

# --------------------------------------------------------------------------
# 7. health — kiểm tra 2 lớp, quy trách nhiệm rõ lớp nào hỏng
# --------------------------------------------------------------------------
HTTP_CODE_ERR=""
http_code() { # $1=url, thêm đối số curl tuỳ chọn ở $@[2..]
    # 034: giữ lý do curl (DNS/TLS/timeout/refused) trong HTTP_CODE_ERR
    # để mã 000 không còn là lỗi mù; chỉ dòng đầu, cắt ngắn.
    local url="$1"; shift
    local out errf
    errf="$(mktemp "${TMPDIR:-/tmp}/mer-curl.XXXXXX" 2>/dev/null || printf '/tmp/mer-curl.%s' "$$")"
    out="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 15 "$@" "$url" 2>"$errf" || true)"
    HTTP_CODE_ERR="$(head -n 1 "$errf" 2>/dev/null | cut -c1-160)"
    rm -f "$errf"
    printf '%s' "${out:-000}"
}
curl_err_suffix() { [[ -n "$HTTP_CODE_ERR" ]] && printf ' (curl: %s)' "$HTTP_CODE_ERR"; }

# Sau khi nginx bị tạo lại (vd: update nginx), container cần vài giây để
# render cấu hình + chạy nginx -t + khởi động xong mới bắt đầu nghe ở
# $HTTPS_PORT. Kiểm tra sức khoẻ chạy ngay lúc đó sẽ thấy 000/502 oan dù hệ
# thống không hỏng. Chờ nginx phản hồi HTTP (bất kỳ mã nào — 200/301/302...
# đều tính là đã nghe; chỉ 000 mới là chưa kết nối được), tối đa ~60s.
# Hết giờ mà vẫn 000 thì vẫn chạy kiểm tra như thường để báo lỗi thật.
wait_nginx() {
    local timeout_s=60 waited=0 code
    while (( waited < timeout_s )); do
        code="$(http_code "https://admin.$DOMAIN:$HTTPS_PORT/login" --resolve "admin.$DOMAIN:$HTTPS_PORT:127.0.0.1" -k)"
        [[ "$code" != "000" ]] && return 0
        (( waited == 0 )) && info "Đang chờ MER nginx sẵn sàng (tối đa ${timeout_s}s)..."
        sleep 2; waited=$((waited + 2))
    done
    warn "MER nginx chưa phản hồi sau ${timeout_s}s — vẫn kiểm tra tiếp để ghi nhận lỗi."
    return 0
}

# nginx render config từ template bind-mount lúc container START; nội
# dung template đổi không đổi compose hash nên `dc up -d` thường KHÔNG
# tạo lại nginx (sự cố 2027-01-02: deploy đổi redirect .shop->.com mà
# nginx vẫn config cũ, health lớp 1 đỏ). Mọi đường up toàn stack khi
# template/compose nginx có thể đã đổi phải force-recreate riêng nginx
# (rẻ, không đụng db) rồi caller wait_healthy + health như thường.
recreate_nginx() {
    info ">> Tạo lại nginx (render template mới)..."
    UP_CONVERGE=1 up_or_die "tạo lại nginx" dc up -d --force-recreate nginx
    wait_nginx
}

# Sự cố 2027-01-02 việc 009: service lõi MỚI (realtime) không có
# container sau update — đường diff thường chỉ apply_services phần bị
# ảnh hưởng, wait_healthy bỏ qua container chưa tạo, health lớp 1 đỏ
# 000. Mọi đường deploy/update phải hội tụ: dịch vụ lõi nào chưa có
# container (hoặc exited/dead/created) thì up -d đúng phần thiếu
# trước health; đang chạy thì không đụng (không recreate db/api/web).
# migrate là one-shot (chạy riêng) và nginx do recreate_nginx lo đúng
# một lần nên loại khỏi đây. Idempotent: đủ container thì no-op.
ensure_core_services() {
    local missing=() build_missing=() svc state
    for svc in "${CORE_SERVICES[@]}"; do
        [[ "$svc" == "migrate" || "$svc" == "nginx" ]] && continue
        state="$(container_state "$svc")"
        case "$state" in
            ""|exited*|dead*|created*)
                missing+=("$svc")
                is_buildable "$svc" && build_missing+=("$svc")
                ;;
        esac
    done
    (( ${#missing[@]} == 0 )) && return 0
    warn "Thiếu container dịch vụ lõi: ${missing[*]} — tạo bổ sung bằng up -d (không recreate dịch vụ đang chạy)..."
    if (( ${#build_missing[@]} > 0 )); then
        dc build "${build_missing[@]}" || die "Build dịch vụ lõi còn thiếu thất bại: ${build_missing[*]}"
    fi
    UP_CONVERGE=1 up_or_die "tạo dịch vụ lõi còn thiếu: ${missing[*]}" dc up -d "${missing[@]}"
}

cmd_health() {
    # 034: đếm pass/fail/warn thật, phân biệt lớp 1 / lớp 2 / cert,
    # kiểm trạng thái container lõi (worker/frontend/db chết mà HTTP
    # vẫn xanh từng bị báo khoẻ), kết luận không nói "khoẻ" khi còn
    # cảnh báo. Exit khác 0 khi có bất kỳ FAIL chặn nào.
    local fail=0 layer1_fail=0 layer2_fail=0 cert_fail=0
    local pass=0 fails=0 warns=0 code svc state
    wait_nginx
    sect "Lớp 1 — container lõi + MER nginx trực tiếp (127.0.0.1:$HTTPS_PORT, bỏ qua gateway)"
    for svc in db api realtime web frontend worker nginx certbot; do
        state="$(container_state "$svc")"
        case "$svc:$state" in
            *:running/healthy|nginx:running|certbot:running)
                ok "  container $svc -> $state"; pass=$((pass + 1)) ;;
            *:)
                err "  container $svc -> chưa được tạo (chạy ./menu.sh vps auto để hội tụ)"; fail=1; layer1_fail=1; fails=$((fails + 1)) ;;
            *)
                err "  container $svc -> $state (xem: $0 logs $svc)"; fail=1; layer1_fail=1; fails=$((fails + 1)) ;;
        esac
    done
    code="$(http_code "https://$DOMAIN_ALIAS:$HTTPS_PORT/" --resolve "$DOMAIN_ALIAS:$HTTPS_PORT:127.0.0.1" -k)"
    if docker exec mer-cms-nginx test -f "/etc/letsencrypt/live/$DOMAIN_ALIAS/fullchain.pem" 2>/dev/null; then
        if [[ "$code" == "200" ]]; then ok "  apex $DOMAIN_ALIAS / -> 200"; pass=$((pass + 1));
        else err "  apex $DOMAIN_ALIAS / -> $code$(curl_err_suffix)"; fail=1; layer1_fail=1; fails=$((fails + 1)); fi
    else
        warn "  apex $DOMAIN_ALIAS / -> $code (cert $DOMAIN_ALIAS chưa cấp, alias vhost đang tắt; $DOMAIN vẫn phục vụ)"; warns=$((warns + 1))
    fi
    code="$(http_code "https://$DOMAIN:$HTTPS_PORT/" --resolve "$DOMAIN:$HTTPS_PORT:127.0.0.1" -k)"
    if docker exec mer-cms-nginx test -f "/etc/letsencrypt/live/$DOMAIN_ALIAS/fullchain.pem" 2>/dev/null; then
        if [[ "$code" == "301" ]]; then ok "  apex $DOMAIN / -> 301 sang $DOMAIN_ALIAS"; pass=$((pass + 1));
        else err "  apex $DOMAIN / -> $code (kỳ vọng 301)$(curl_err_suffix)"; fail=1; layer1_fail=1; fails=$((fails + 1)); fi
    else
        if [[ "$code" == "200" ]]; then ok "  apex $DOMAIN / -> 200 (chưa cert $DOMAIN_ALIAS, chưa 301 — chạy ./menu.sh vps ssl-auto)"; pass=$((pass + 1));
        else err "  apex $DOMAIN / -> $code (kỳ vọng 200 khi chưa cert $DOMAIN_ALIAS)$(curl_err_suffix)"; fail=1; layer1_fail=1; fails=$((fails + 1)); fi
    fi
    code="$(http_code "https://api.$DOMAIN:$HTTPS_PORT/api/v1/health" --resolve "api.$DOMAIN:$HTTPS_PORT:127.0.0.1" -k)"
    if [[ "$code" == "200" ]]; then ok "  api /api/v1/health -> 200"; pass=$((pass + 1));
    else err "  api /api/v1/health -> $code$(curl_err_suffix)"; fail=1; layer1_fail=1; fails=$((fails + 1)); fi
    code="$(http_code "https://admin.$DOMAIN:$HTTPS_PORT/login" --resolve "admin.$DOMAIN:$HTTPS_PORT:127.0.0.1" -k)"
    if [[ "$code" == "200" ]]; then ok "  admin /login -> 200"; pass=$((pass + 1));
    else err "  admin /login -> $code$(curl_err_suffix)"; fail=1; layer1_fail=1; fails=$((fails + 1)); fi
    code="$(http_code "http://127.0.0.1:${REALTIME_HOST_PORT:-13003}/healthz")"
    if [[ "$code" == "200" ]]; then
        ok "  realtime 127.0.0.1:${REALTIME_HOST_PORT:-13003}/healthz -> 200"; pass=$((pass + 1))
    elif [[ -z "$(container_state realtime)" ]]; then
        err "  realtime /healthz -> $code$(curl_err_suffix) (container realtime chưa được tạo — chạy ./menu.sh vps auto để tự tạo, hoặc: docker compose -f compose.yaml -f compose.prod.yaml up -d realtime)"; fail=1; layer1_fail=1; fails=$((fails + 1))
    else
        err "  realtime /healthz -> $code$(curl_err_suffix) (service realtime chưa khoẻ — xem: $0 logs realtime)"; fail=1; layer1_fail=1; fails=$((fails + 1))
    fi

    sect "Lớp 2 — Public qua gateway nginx hệ thống/panel (80/443), đủ 14 host hai domain"
    # host|path|kỳ vọng|mức: fail = chặn deploy, warn = cảnh báo (thiếu
    # DNS/panel/cert phía .com/docs/dev không chặn .shop đang phục vụ).
    local spec host path expect level
    local legacy_expect=301
    docker exec mer-cms-nginx test -f "/etc/letsencrypt/live/$DOMAIN_ALIAS/fullchain.pem" 2>/dev/null || legacy_expect=200
    for spec in \
        "$DOMAIN|/|$legacy_expect|fail" "www.$DOMAIN|/|301|fail" \
        "admin.$DOMAIN|/login|200|fail" "api.$DOMAIN|/api/v1/health|200|fail" \
        "docs.$DOMAIN|/|200|warn" "dev.$DOMAIN|/dev-console|200,302|warn" \
        "ws.$DOMAIN|/healthz|200|warn" \
        "$DOMAIN_ALIAS|/|200|warn" "www.$DOMAIN_ALIAS|/|301|warn" \
        "admin.$DOMAIN_ALIAS|/login|200|warn" "api.$DOMAIN_ALIAS|/api/v1/health|200|warn" \
        "docs.$DOMAIN_ALIAS|/|200|warn" "dev.$DOMAIN_ALIAS|/dev-console|200,302|warn" \
        "ws.$DOMAIN_ALIAS|/healthz|200|warn"; do
        IFS='|' read -r host path expect level <<< "$spec"
        code="$(http_code "https://$host$path")"
        if [[ ",$expect," == *",$code,"* ]]; then
            ok "  https://$host$path -> $code"; pass=$((pass + 1))
        elif [[ "$level" == "fail" ]]; then
            err "  https://$host$path -> $code (kỳ vọng $expect)$(curl_err_suffix)"; fail=1; layer2_fail=1; fails=$((fails + 1))
        else
            warn "  https://$host$path -> $code (kỳ vọng $expect; kiểm tra DNS + gateway forward + cert — chạy ./menu.sh vps ssl-auto --panel-install)$(curl_err_suffix)"; warns=$((warns + 1))
        fi
    done
    sect "Hạn cert từng lineage"
    local lineage days
    for lineage in "$DOMAIN" "$DOMAIN_ALIAS"; do
        days="$(cert_days_left "$lineage")"
        if [[ -z "$days" ]]; then warn "  Cert $lineage: chưa có/không đọc được — chạy ./menu.sh vps ssl-auto"; warns=$((warns + 1))
        elif (( days < 0 )); then err "  Cert $lineage ĐÃ HẾT HẠN — chạy ./menu.sh vps ssl-auto"; fail=1; cert_fail=1; fails=$((fails + 1))
        elif (( days <= 30 )); then warn "  Cert $lineage còn $days ngày — ssl-auto sẽ gia hạn"; warns=$((warns + 1))
        else ok "  Cert $lineage còn $days ngày"; pass=$((pass + 1)); fi
    done

    sect "Kết luận (pass=$pass fail=$fails warn=$warns)"
    if (( fail == 0 && warns == 0 )); then
        ok "Cả 2 lớp đều khoẻ (pass=$pass, fail=0, warn=0)."
    elif (( fail == 0 )); then
        warn "Lớp chặn khoẻ nhưng còn $warns cảnh báo không chặn (pass=$pass, fail=0, warn=$warns) — xem các dòng ! ở trên, thường là DNS/gateway/cert phía alias/docs/dev/ws."
    else
        (( layer1_fail == 1 )) && err "Hỏng ở LỚP 1 (container lõi / stack MER / MER nginx). Kiểm tra: $0 ps ; $0 logs nginx ; $0 logs api"
        (( layer2_fail == 1 )) && err "Hỏng ở LỚP 2 public (gateway nginx hệ thống /etc/nginx/sites-enabled/ hoặc aaPanel -> 127.0.0.1:$HTTPS_PORT). Kiểm tra file gateway site $DOMAIN + cert đọc từ volume $LE_VOLUME, rồi ./menu.sh vps ssl-auto --panel-install."
        (( cert_fail == 1 )) && err "Cert đã hết hạn — chạy ./menu.sh vps ssl-auto ngay."
        err "Health THẤT BẠI (pass=$pass, fail=$fails, warn=$warns)."
    fi
    return $fail
}

# --------------------------------------------------------------------------
# 8. deploy / update
# --------------------------------------------------------------------------
preflight() {
    require_docker
    sect "Preflight"
    local avail_kb avail_gb
    avail_kb="$(df -Pk "$PROJECT_DIR" 2>/dev/null | awk 'NR==2 {print $4}')"
    avail_gb=$(( ${avail_kb:-0} / 1024 / 1024 ))
    if (( avail_gb < MIN_FREE_GB )); then
        die "Disk chỉ còn ${avail_gb}GB trống (< ${MIN_FREE_GB}GB tối thiểu). Dọn disk trước khi deploy (ảnh docker cũ: docker image prune — KHÔNG prune volume)."
    fi
    ok "Disk trống: ${avail_gb}GB"
    # Sinh khoá mã hoá còn thiếu TRƯỚC env_sanity/build/up để container
    # nhận khoá ngay lần deploy này và health/status hết cảnh báo thiếu.
    ensure_encryption_secret_keys
    env_sanity 0
    (( ENV_PROBLEMS == 0 )) || die "Preflight dừng: .env còn $ENV_PROBLEMS vấn đề bắt buộc (xem ở trên)."
    if git_dirty_tracked; then
        err "Cây thư mục có thay đổi chưa commit:"
        git status --porcelain --untracked-files=no | sed 's/^/    /' >&2
        die "Preflight dừng: script không tự stash/commit. Xử lý các thay đổi trên rồi chạy lại."
    fi
    ok "Cây thư mục sạch, .env đạt yêu cầu."
    validate_compose
    ensure_external_volumes
}

# Build (nếu có build:) + tạo lại các dịch vụ trong danh sách $1 (mỗi dòng 1 tên)
apply_services() {
    local svcs="$1" build_list=() plain_list=() s
    while IFS= read -r s; do
        [[ -z "$s" ]] && continue
        if is_buildable "$s"; then build_list+=("$s"); else plain_list+=("$s"); fi
    done <<< "$svcs"
    if (( ${#build_list[@]} > 0 )); then
        info ">> Build: ${build_list[*]}"
        dc build "${build_list[@]}" || die "Build thất bại: ${build_list[*]}"
        # Backend dùng chung 1 image: chạy migrate một lần trước khi up api
        local b
        for b in "${build_list[@]}"; do
            if [[ "$b" == "api" || "$b" == "worker" || "$b" == "web" || "$b" == "realtime" ]]; then
                info ">> Chạy migrate (one-shot) bằng image mới..."
                dc run --rm migrate || die "Migrate thất bại — KHÔNG up dịch vụ mới. Kiểm tra log migrate ở trên."
                break
            fi
        done
        info ">> Up: ${build_list[*]}"
        # 034: cùng chốt với apply_plan (011-018) — image tag đổi mà
        # không force-recreate thì compose có thể giữ container cũ.
        up_or_die "${build_list[*]}" dc up -d --no-deps --force-recreate "${build_list[@]}"
    fi
    if (( ${#plain_list[@]} > 0 )); then
        local normal=() p
        for p in "${plain_list[@]}"; do
            if [[ "$p" == "docs" ]]; then
                info ">> Up: docs (profile docs)"
                up_or_die "docs" dc_docs up -d docs
            elif [[ "$p" == "pgadmin" ]]; then
                info ">> Up: pgadmin (profile admin)"
                up_or_die "pgadmin" dc_admin up -d pgadmin
            else
                normal+=("$p")
            fi
        done
        if (( ${#normal[@]} > 0 )); then
            info ">> Tạo lại (không build): ${normal[*]}"
            up_or_die "tạo lại ${normal[*]}" dc up -d --no-deps --force-recreate "${normal[@]}"
        fi
    fi
}

# IndexNow: sau deploy/update thành công, tự submit toàn bộ URL trong
# sitemap (trang vừa đổi do bản deploy này) thay vì chờ chạy tay —
# Ahrefs từng báo "Changed pages not submitted to IndexNow" vì bước
# thủ công bị quên. --soft: IndexNow lỗi/chậm KHÔNG BAO GIỜ làm hỏng
# deploy đã xong. Tắt hẳn: MER_INDEXNOW_ENABLED=0 trong .env (cùng
# công tắc với hook tự động trong api khi publish/sửa/xoá nội dung).
submit_indexnow_soft() {
    local enabled="${MER_INDEXNOW_ENABLED:-$(env_get MER_INDEXNOW_ENABLED)}"
    if [[ "$enabled" == "0" ]]; then
        info "IndexNow: tắt (MER_INDEXNOW_ENABLED=0) — bỏ qua submit sau deploy."
        return 0
    fi
    if [[ ! -f scripts/indexnow-submit.mjs ]]; then
        warn "IndexNow: không thấy scripts/indexnow-submit.mjs — bỏ qua (không ảnh hưởng deploy)."
        return 0
    fi
    info ">> IndexNow: submit URL sitemap sau deploy (soft, lỗi không chặn deploy)..."
    # Retry ngắn hơn mặc định của script để không kéo dài update:
    # hook trong api + lần update sau sẽ submit lại nếu lần này hụt.
    local retries="${MER_INDEXNOW_RETRIES:-$(env_get MER_INDEXNOW_RETRIES)}"
    local delay="${MER_INDEXNOW_RETRY_DELAY_MS:-$(env_get MER_INDEXNOW_RETRY_DELAY_MS)}"
    local key="${MER_INDEXNOW_KEY:-$(env_get MER_INDEXNOW_KEY)}"
    local host="${MER_INDEXNOW_HOST:-$(env_get MER_INDEXNOW_HOST)}"
    if command -v node >/dev/null 2>&1; then
        MER_INDEXNOW_ENABLED="$enabled" MER_INDEXNOW_KEY="$key" MER_INDEXNOW_HOST="$host" DOMAIN_ALIAS="$DOMAIN_ALIAS" \
        MER_INDEXNOW_RETRIES="${retries:-1}" MER_INDEXNOW_RETRY_DELAY_MS="${delay:-5000}" \
            node scripts/indexnow-submit.mjs --soft || true
    else
        # Host VPS có thể không có node: chạy script qua stdin trong
        # container api (đã healthy ở bước này) thay vì bỏ qua.
        dc exec -T \
            -e MER_INDEXNOW_ENABLED="$enabled" -e MER_INDEXNOW_KEY="$key" -e MER_INDEXNOW_HOST="$host" -e DOMAIN_ALIAS="$DOMAIN_ALIAS" \
            -e MER_INDEXNOW_RETRIES="${retries:-1}" \
            -e MER_INDEXNOW_RETRY_DELAY_MS="${delay:-5000}" \
            api node --input-type=module - --soft \
            < scripts/indexnow-submit.mjs || \
            warn "IndexNow: submit qua container api không chạy được — bỏ qua, deploy vẫn hoàn tất. Chạy tay khi rảnh: node scripts/indexnow-submit.mjs --soft"
    fi
    return 0
}

cmd_deploy() {
    [[ "${1:-}" == "--force" ]] && FORCE_REBUILD=1
    sect "DEPLOY — MER (mer-cms)"
    preflight
    safe_pull
    validate_compose
    smart_plan "__ALL__"
    apply_plan
    ensure_core_services
    maybe_recreate_nginx
    wait_healthy 240 || true
    health_or_die "Deploy xong nhưng kiểm tra sức khoẻ THẤT BẠI (xem quy trách nhiệm + chẩn đoán ở trên)."
    record_deploy_proof marker
    submit_indexnow_soft
    ok "DEPLOY HOÀN TẤT."
}

cmd_update() {
    local target="" arg
    for arg in "$@"; do
        if [[ "$arg" == "--force" ]]; then FORCE_REBUILD=1; else target="$arg"; fi
    done
    sect "UPDATE thông minh — MER (mer-cms)"
    preflight
    safe_pull
    validate_compose
    if [[ -n "$target" ]]; then
        validate_service "$target" || die "Dịch vụ không hợp lệ: $target (hợp lệ: ${CORE_SERVICES[*]} docs pgadmin)"
        info ">> Cập nhật riêng dịch vụ: $target"
        # 034: chụp bằng chứng trước cho service lõi để verify sau
        # health + ghi fingerprint riêng service này (docs/pgadmin/
        # migrate không thuộc fingerprint lõi).
        PLAN_PROVEN=""; PLAN_ROWS=""
        case " ${CORE_SERVICES[*]} " in
            *" $target "*)
                if [[ "$target" != "migrate" ]]; then
                    local t_action="recreate"
                    is_buildable "$target" && t_action="rebuild"
                    [[ -z "$(container_state "$target")" ]] && t_action="create"
                    PLAN_ROWS="$target|$t_action|$(stored_fingerprint "$target")|$(service_fingerprint "$target")|$(container_id "$target")|$(container_image_id "$target")"$'\n'
                    PLAN_PROVEN="$target"$'\n'
                fi ;;
        esac
        apply_services "$target"
        ensure_core_services
        # nginx render template lúc start: mọi đường update đều tạo lại
        # nginx đúng một lần trước health (target=nginx đã force-recreate
        # trong apply_services rồi, không làm lần hai).
        [[ "$target" == "nginx" ]] || recreate_nginx
        wait_healthy 240 || true
        health_or_die "Update xong nhưng kiểm tra sức khoẻ THẤT BẠI (xem quy trách nhiệm + chẩn đoán ở trên)."
        # Cập nhật riêng 1 dịch vụ KHÔNG ghi marker deploy toàn hệ thống:
        # các dịch vụ còn lại có thể vẫn đang chạy bản code cũ hơn HEAD.
        # Nhưng fingerprint của chính service này thì ghi sau khi bằng
        # chứng khớp (034), để lần smart update sau reuse có proof.
        [[ -n "$PLAN_ROWS" ]] && record_deploy_proof nomarker
        info "Cập nhật riêng dịch vụ $target xong — không ghi marker deploy toàn hệ thống."
        submit_indexnow_soft
        ok "UPDATE HOÀN TẤT."
        return 0
    fi

    # Quyết định bỏ qua build dựa trên marker bản đã deploy, KHÔNG chỉ
    # dựa vào việc lần pull này có commit mới hay không: code có thể đã
    # được kéo ngoài manage.sh (git pull tay, lần update trước bị ngắt
    # sau khi pull...) khiến HEAD trên đĩa mới hơn container đang chạy.
    local head deployed files svcs
    head="$(git rev-parse HEAD)"
    deployed="$(deployed_revision)"
    if [[ "$deployed" == "$head" ]]; then
        if [[ "$FORCE_REBUILD" != "1" ]]; then
            info "Marker khớp HEAD (${head:0:8}) — KHÔNG bỏ qua kiểm chứng: vẫn smart_plan kiểm tra fingerprint + bằng chứng image từng service, service nào thiếu proof (container cũ) sẽ build lại:"
            smart_plan ""
            apply_plan
            ensure_core_services
            maybe_recreate_nginx
            wait_healthy 240 || true
            health_or_die "Kiểm tra sức khoẻ thất bại."
            record_deploy_proof nomarker
            submit_indexnow_soft
            ok "Đã ở bản mới nhất (tái sử dụng container không đổi)."
            return 0
        fi
        info "Ép --force: làm lại toàn bộ service dù marker khớp."
    fi

    if [[ -n "$deployed" ]] && git merge-base --is-ancestor "$deployed" "$head"; then
        # Biết chính xác container đang ở bản nào: chỉ build phần chênh
        # lệch marker..HEAD (gồm cả commit vừa pull lẫn commit đã kéo từ
        # trước mà chưa deploy).
        files="$(git diff --name-only "$deployed" "$head")"
        if (( PULL_CHANGED == 0 )); then
            warn "Code trên đĩa đã ở bản ${head:0:8} nhưng bản đã deploy mới là ${deployed:0:8} (code có thể đã được kéo ngoài manage.sh, hoặc lần update trước chưa chạy tới bước build) — build phần chênh lệch thay vì bỏ qua."
        else
            info ">> Bản đã deploy: ${deployed:0:8} -> bản code hiện tại: ${head:0:8}."
        fi
        svcs="$(services_for_changes "$files")"
        # Compose đổi không còn build toàn bộ: fingerprint gồm khối
        # compose từng service nên chỉ service có định nghĩa đổi mới
        # rebuild/recreate, còn lại reuse (011-016).
        if [[ "$FORCE_REBUILD" == "1" || "$svcs" == *__ALL__* ]]; then
            info ">> So fingerprint từng service, chỉ làm phần đổi (force thì làm hết)."
            smart_plan "__ALL__"
        elif [[ -z "$svcs" ]]; then
            info ">> Phần code chưa deploy chỉ chạm docs/scripts/cấu hình không thuộc container nào."
            smart_plan ""
        else
            info ">> Dịch vụ bị ảnh hưởng bởi phần code chưa deploy: $(printf '%s' "$svcs" | paste -sd' ' -)"
            smart_plan "$svcs"
        fi
        apply_plan
    else
        # Marker thiếu/hỏng/không phải tổ tiên của HEAD: không chứng minh
        # được container đang chạy bản code nào. Build lại toàn bộ dịch
        # vụ có image MỘT lần để đồng bộ, rồi ghi marker — các lần update
        # sau sẽ lại đi đường tắt theo marker.
        warn "Không chứng minh được container đang chạy đúng bản code hiện tại (${head:0:8}): marker deploy ${DEPLOYED_REVISION_FILE##*/} thiếu, hỏng, hoặc không thuộc lịch sử của HEAD."
        # Có fingerprint đã deploy thì vẫn chỉ làm service lệch; chưa
        # có fingerprint nào thì smart_plan tự rebuild đồng bộ lần đầu.
        smart_plan "__ALL__"
        apply_plan
    fi
    # Hội tụ service lõi còn thiếu (vd service mới realtime ở đường
    # diff thường) rồi recreate nginx đúng một lần cho mọi đường
    # update còn lại (__ALL__/diff rỗng/diff thường/marker thiếu)
    # trước health; marker chỉ ghi sau health đạt.
    ensure_core_services
    maybe_recreate_nginx
    wait_healthy 240 || true
    health_or_die "Update xong nhưng kiểm tra sức khoẻ THẤT BẠI (xem quy trách nhiệm + chẩn đoán ở trên)."
    record_deploy_proof marker
    submit_indexnow_soft
    ok "UPDATE HOÀN TẤT."
}

# --------------------------------------------------------------------------
# 9. SSL — bọc infra/scripts/*; sau gia hạn nạp lại CẢ 2 lớp nginx
# --------------------------------------------------------------------------
reload_mer_nginx() {
    dc exec -T nginx nginx -s reload >/dev/null 2>&1 && ok "Đã reload MER nginx." || warn "Không reload được MER nginx qua exec (container chưa chạy?) — nginx watcher cũng tự reload trong ~1 phút nhờ volume signal."
}
# panel_nginx_run <label> <cmd...>: chạy lệnh panel nginx, GIỮ stderr
# thật (cắt 8 dòng cuối) để lỗi reload/-t không còn bị nuốt (011-011:
# VPS báo "reload thất bại" mà không biết vì sao). Trả mã thoát lệnh.
panel_nginx_run() {
    local label="$1"; shift
    local out rc
    out="$("$@" 2>&1)"; rc=$?
    if [[ -n "$out" ]]; then
        printf '%s\n' "$out" | tail -n 8 | sed "s/^/    [$label] /" >&2
    fi
    return $rc
}
# gateway_nginx_vars <kind>: đặt GW_BIN/GW_CONF/GW_PREFIX/GW_PID_FILES/
# GW_LABEL theo gateway được chọn (system = nginx hệ thống Ubuntu giữ
# 80/443 thật trên VPS; panel = aaPanel). Mặc định panel cho tương thích.
gateway_nginx_vars() {
    if [[ "${1:-panel}" == "system" ]]; then
        GW_BIN="${SYSTEM_NGINX_BIN:-/usr/sbin/nginx}"
        GW_CONF="${SYSTEM_NGINX_CONF:-/etc/nginx/nginx.conf}"
        GW_PREFIX=""
        GW_PID_FILES="${SYSTEM_NGINX_PID_FILES:-/var/run/nginx.pid}"
        GW_LABEL="nginx hệ thống"
    else
        GW_BIN="$PANEL_NGINX_BIN"; GW_CONF="$PANEL_NGINX_CONF"
        GW_PREFIX="$PANEL_NGINX_PREFIX"; GW_PID_FILES="$PANEL_NGINX_PID_FILES"
        GW_LABEL="panel nginx"
    fi
}
# panel_nginx_test [kind]: nginx -t của gateway đã chọn, stderr thật.
panel_nginx_test() {
    gateway_nginx_vars "${1:-panel}"
    panel_nginx_run "nginx -t" "$GW_BIN" -t -c "$GW_CONF"
}
# panel_nginx_reload_try [kind]: thử reload gateway đã chọn theo thứ
# tự, dừng ở cách đầu tiên thành công, in stderr từng cách fail:
#   1) -s reload -c conf
#   2) -s reload -p prefix -c conf (chỉ panel: aaPanel prefix khác)
#   3) HUP master pid (pid file/pid khai trong conf), chỉ khi pid đúng
#      là tiến trình nginx (VPS: pid hệ thống /var/run/nginx.pid)
#   4) /etc/init.d/nginx reload
panel_nginx_reload_try() {
    gateway_nginx_vars "${1:-panel}"
    panel_nginx_run "reload" "$GW_BIN" -s reload -c "$GW_CONF" && return 0
    if [[ -n "$GW_PREFIX" ]]; then
        warn "  Reload $GW_LABEL cách 1 (-s reload) fail — thử prefix $GW_PREFIX"
        panel_nginx_run "reload -p" "$GW_BIN" -s reload -p "$GW_PREFIX" -c "$GW_CONF" && return 0
    fi
    local pid_file pid declared
    declared="$(sed -n 's/^[[:space:]]*pid[[:space:]]\+\([^;]*\);.*/\1/p' "$GW_CONF" 2>/dev/null | head -n1)"
    for pid_file in $GW_PID_FILES ${declared:+"$declared"}; do
        [[ -r "$pid_file" ]] || continue
        pid="$(tr -dc '0-9' < "$pid_file" | head -c 10)"
        [[ -n "$pid" && -d "/proc/$pid" ]] || continue
        if grep -qa nginx "/proc/$pid/cmdline" 2>/dev/null || [[ "$(cat "/proc/$pid/comm" 2>/dev/null)" == nginx* ]]; then
            if kill -HUP "$pid" 2>/dev/null; then
                info "  Đã HUP $GW_LABEL master pid $pid ($pid_file)."
                return 0
            fi
            warn "  HUP $GW_LABEL pid $pid ($pid_file) fail."
        else
            warn "  Bỏ qua pid $pid ($pid_file): không phải tiến trình nginx."
        fi
    done
    if [[ -x "$PANEL_NGINX_INITD" ]]; then
        panel_nginx_run "init.d reload" "$PANEL_NGINX_INITD" reload && return 0
    fi
    return 1
}
# gateway_candidates <dir>: in đường dẫn file gateway MER trong thư mục
# (theo symlink tới file đích, khử trùng): server_name chứa apex
# $DOMAIN + proxy_pass về MER nginx 127.0.0.1:$HTTPS_PORT|$HTTP_PORT.
gateway_candidates() {
    local dir="$1" f real domain_re="${DOMAIN//./\\.}" seen=" "
    [[ -d "$dir" ]] || return 0
    for f in "$dir"/*; do
        [[ -f "$f" ]] || continue
        [[ "$f" == *.mer-backup-* ]] && continue
        real="$(readlink -f "$f" 2>/dev/null || printf '%s' "$f")"
        [[ "$seen" == *" $real "* ]] && continue
        seen="$seen$real "
        if grep -Eq "^[[:space:]]*server_name([[:space:]][^;]*)?[[:space:]]${domain_re}([[:space:];]|$)" "$real" 2>/dev/null \
           && grep -Eq "proxy_pass[[:space:]]+https?://127\.0\.0\.1:(${HTTPS_PORT}|${HTTP_PORT})([/;[:space:]]|$)" "$real" 2>/dev/null; then
            printf '%s\n' "$real"
        fi
    done
}
# gateway_discover: đặt GW_KIND/GW_FILE = gateway public thật, ưu tiên
# nginx hệ thống (sites-enabled) khi cả hai nơi đều có đúng 1 ứng viên;
# trả 1 nếu không nơi nào có đúng 1 ứng viên.
gateway_discover() {
    local sys=() panel=()
    mapfile -t sys < <(gateway_candidates "${SYSTEM_NGINX_SITES_DIR:-/etc/nginx/sites-enabled}")
    mapfile -t panel < <(gateway_candidates "$PANEL_VHOST_DIR")
    GW_SYS_COUNT=${#sys[@]}; GW_PANEL_COUNT=${#panel[@]}
    if (( ${#sys[@]} == 1 )); then GW_KIND=system; GW_FILE="${sys[0]}"; return 0; fi
    if (( ${#sys[@]} == 0 && ${#panel[@]} == 1 )); then GW_KIND=panel; GW_FILE="${panel[0]}"; return 0; fi
    GW_KIND=""; GW_FILE=""; return 1
}
reload_panel_nginx() {
    # Reload đúng gateway public thật (011-013): ưu tiên nginx hệ thống.
    if gateway_discover; then
        gateway_nginx_vars "$GW_KIND"
        if [[ ! -x "$GW_BIN" ]]; then
            info "Không thấy $GW_LABEL ($GW_BIN) trên máy này — bỏ qua lớp gateway."
            return 0
        fi
        if panel_nginx_test "$GW_KIND"; then
            panel_nginx_reload_try "$GW_KIND" \
                && ok "Đã reload $GW_LABEL ($GW_FILE; đọc cert trực tiếp từ volume $LE_VOLUME nên bắt buộc sau gia hạn)." \
                || warn "Reload $GW_LABEL thất bại mọi cách (stderr ở trên) — chạy tay: $GW_BIN -s reload -c $GW_CONF"
        else
            warn "$GW_LABEL config test KHÔNG đạt (stderr ở trên) — bỏ qua reload. Kiểm tra: $GW_BIN -t -c $GW_CONF"
        fi
    elif [[ -x "$PANEL_NGINX_BIN" ]]; then
        if panel_nginx_test panel; then
            panel_nginx_reload_try panel \
                && ok "Đã reload panel nginx (nó đọc cert trực tiếp từ volume $LE_VOLUME nên bước này bắt buộc sau gia hạn)." \
                || warn "Reload panel nginx thất bại mọi cách (stderr ở trên) — chạy tay: $PANEL_NGINX_BIN -s reload -c $PANEL_NGINX_CONF"
        else
            warn "Panel nginx config test KHÔNG đạt (stderr ở trên) — bỏ qua reload. Kiểm tra: $PANEL_NGINX_BIN -t -c $PANEL_NGINX_CONF"
        fi
    else
        info "Không thấy panel nginx ($PANEL_NGINX_BIN) trên máy này — bỏ qua lớp panel."
    fi
}


# --------------------------------------------------------------------------
# SSL hai domain (011-003, +ws 011-009): 14 host = apex/www/admin/api/docs/dev/ws x
# DOMAIN (.shop, legacy) + DOMAIN_ALIAS (.com, chính). Một lệnh
# `./menu.sh vps ssl-auto`: DNS -> probe ACME qua panel -> cấp/gia hạn
# cert HTTP-01 webroot (idempotent) -> recreate nginx + reload panel
# -> health 12 host. Panel chưa forward thì sinh sẵn file vhost panel
# để dán, in đúng bước tối thiểu, KHÔNG tự ghi vào thư mục panel.
# --------------------------------------------------------------------------
SSL_HOSTS_PREFIXES=("" "www." "admin." "api." "docs." "dev." "ws.")
ssl_all_hosts() { # in 14 host, mỗi dòng một host
    local d pre
    for d in "$DOMAIN" "$DOMAIN_ALIAS"; do
        for pre in "${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$d"; done
    done
}
# cert_days_left <lineage> -> số ngày còn lại, rỗng nếu chưa có cert
cert_days_left() {
    local mp cf end epoch
    mp="$(docker volume inspect --format '{{.Mountpoint}}' "$LE_VOLUME" 2>/dev/null || true)"
    [[ -z "$mp" ]] && mp="/var/lib/docker/volumes/${LE_VOLUME}/_data"
    cf="$mp/live/$1/fullchain.pem"
    [[ -r "$cf" ]] || { printf ''; return 0; }
    end="$(openssl x509 -noout -enddate -in "$cf" 2>/dev/null | cut -d= -f2 || true)"
    [[ -n "$end" ]] || { printf ''; return 0; }
    epoch="$(date -d "$end" +%s 2>/dev/null || echo 0)"
    printf '%s' "$(( (epoch - $(date +%s)) / 86400 ))"
}
# acme_probe <host>: ghi token vào webroot dùng chung rồi curl public
# http://host/.well-known/acme-challenge/<token>; khớp nội dung = panel
# đã forward HTTP host này về MER nginx (điều kiện HTTP-01).
acme_probe() {
    local host="$1" token resp body status
    token="mer-probe-$(date +%s)-$$"
    docker run --rm -v mer-cms_mer-certbot-www:/var/www/certbot alpine \
        sh -c "mkdir -p /var/www/certbot/.well-known/acme-challenge && printf '%s' '$token' > /var/www/certbot/.well-known/acme-challenge/$token" >/dev/null 2>&1 || return 1
    resp="$(curl -s -w $'\n%{http_code}' --max-time 15 "http://$host/.well-known/acme-challenge/$token" 2>/dev/null || true)"
    docker run --rm -v mer-cms_mer-certbot-www:/var/www/certbot alpine \
        rm -f "/var/www/certbot/.well-known/acme-challenge/$token" >/dev/null 2>&1 || true
    status="${resp##*$'\n'}"; body="${resp%$'\n'*}"
    [[ "$status" =~ ^[0-9]{3}$ ]] || status="000"
    if [[ "$body" != "$token" ]]; then
        warn "  $host: probe ACME HTTP $status, nội dung không khớp token (kỳ vọng 200 qua khối listen 80 acme-challenge -> 127.0.0.1:$HTTP_PORT)"
        return 1
    fi
}
# Sinh file vhost panel (aaPanel/nginx gateway 80/443 -> MER nginx
# 127.0.0.1:$HTTPS_PORT, giữ Host/SNI; HTTP chỉ acme-challenge + 301).
# Chỉ ghi vào thư mục dự án để Peter dán/chỉ định — không tự ghi panel.
write_panel_vhost() {
    local out="$PROJECT_DIR/panel-vhost-${DOMAIN_ALIAS}.conf" hosts="" pre https_block=""
    # Cert alias chưa cấp thì vhost panel CHỈ có HTTP (acme + 301): block
    # 443 trỏ cert chưa tồn tại làm panel nginx -t fail, không reload
    # được. Cấp cert xong ssl-auto sinh lại bản đủ 443 để dán lần hai.
    if [[ -n "$(cert_days_left "$DOMAIN_ALIAS")" ]]; then https_block=1; fi
    for pre in "${SSL_HOSTS_PREFIXES[@]}"; do hosts="$hosts ${pre}${DOMAIN_ALIAS}"; done
    cat > "$out" <<EOF
# Panel gateway vhost cho ${DOMAIN_ALIAS} — sinh bởi ./menu.sh vps ssl-auto.
# Cách dùng aaPanel: Website -> Add site (domain: ${DOMAIN_ALIAS}, thêm
# www/admin/api/docs/dev/ws.${DOMAIN_ALIAS}) -> Config: thay toàn bộ bằng
# nội dung file này -> Save -> chạy lại ./menu.sh vps ssl-auto.
# Cert panel đọc thẳng volume letsencrypt của MER (cùng file MER nginx).
server {
    listen 80;
    server_name${hosts};
    location /.well-known/acme-challenge/ {
        proxy_pass http://127.0.0.1:${HTTP_PORT};
        proxy_set_header Host \$host;
    }
    location / { return 301 https://\$host\$request_uri; }
}
EOF
    [[ -n "$https_block" ]] && cat >> "$out" <<EOF
server {
    listen 443 ssl;
    http2 on;
    server_name${hosts};
    ssl_certificate     /var/lib/docker/volumes/${LE_VOLUME}/_data/live/${DOMAIN_ALIAS}/fullchain.pem;
    ssl_certificate_key /var/lib/docker/volumes/${LE_VOLUME}/_data/live/${DOMAIN_ALIAS}/privkey.pem;
    ssl_protocols TLSv1.2 TLSv1.3;
    client_max_body_size 25m;
    location / {
        proxy_pass https://127.0.0.1:${HTTPS_PORT};
        proxy_ssl_server_name on;
        proxy_ssl_name \$host;
        proxy_ssl_verify off;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto https;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 3600s;
    }
}
EOF
    printf '%s' "$out"
}
# issue_lineage <domain>: certbot HTTP-01 webroot cho 7 host của domain,
# --keep-until-expiring + kiểm tra hạn trước: còn >30 ngày thì bỏ qua
# (idempotent, không ghi đè cert còn hạn, không xoá volume).
issue_lineage() {
    local domain="$1" days email pre args=()
    days="$(cert_days_left "$domain")"
    if [[ -n "$days" ]] && (( days > 30 )); then
        ok "  Cert $domain còn $days ngày (>30) — bỏ qua, không cấp lại."
        return 0
    fi
    email="$(env_get SSL_EMAIL)"
    if [[ -z "$email" ]]; then
        warn "  .env thiếu SSL_EMAIL — certbot cần email để cấp $domain. Điền SSL_EMAIL vào .env rồi chạy lại ssl-auto."
        return 1
    fi
    for pre in "${SSL_HOSTS_PREFIXES[@]}"; do args+=(-d "${pre}${domain}"); done
    info ">> Cấp/gia hạn cert $domain (HTTP-01 webroot, 7 host)..."
    dc run --rm --entrypoint certbot certbot certonly --webroot -w /var/www/certbot \
        --cert-name "$domain" "${args[@]}" \
        --email "$email" --agree-tos --non-interactive --keep-until-expiring \
        --deploy-hook 'touch /var/run/nginx-signal/.reload-nginx'
}
# panel_install_hosts: 9 host panel còn thiếu = 7 host DOMAIN_ALIAS +
# dev.$DOMAIN + ws.$DOMAIN (.shop chưa forward như .com).
panel_install_hosts() {
    local pre
    for pre in "${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$DOMAIN_ALIAS"; done
    printf 'dev.%s\n' "$DOMAIN"
    printf 'ws.%s\n' "$DOMAIN"
}
panel_install_manual() {
    warn "  Không tự sửa gateway (không chắc chắn). Làm tay trên gateway public thật:"
    info "  nginx hệ thống: ${SYSTEM_NGINX_SITES_DIR:-/etc/nginx/sites-enabled}/ (file site $DOMAIN) hoặc aaPanel site $DOMAIN — thêm host: $(panel_install_hosts | tr '\n' ' ')"
    info "  Xong chạy lại: ./menu.sh vps ssl-auto --panel-install"
}
# panel_install (011-008, nhắm gateway thật 011-013): tự cập nhật file
# gateway public — ưu tiên nginx HỆ THỐNG (/etc/nginx/sites-enabled/*,
# theo symlink) vì đó là tiến trình giữ 80/443 trên VPS; vhost aaPanel
# chỉ là dự phòng khi hệ thống không có ứng viên. Chỉ sửa khi CHẮC
# CHẮN: đúng một ứng viên ở nơi được chọn (server_name apex $DOMAIN +
# proxy MER), host đích không thuộc file khác cùng thư mục. Nội dung:
#   - khối listen 80 phủ apex: server_name đủ 14 host + location
#     /.well-known/acme-challenge/ proxy về MER $HTTP_PORT;
#   - khối listen 443 cert $DOMAIN: chỉ thêm dev/ws.$DOMAIN (wildcard
#     .shop phủ), KHÔNG đưa host .com vào cert .shop;
#   - cert $DOMAIN_ALIAS đã có: khối marker MER-ALIAS-443 riêng 7 host
#     .com + cert lineage .com + proxy SNI về MER $HTTPS_PORT.
# Backup timestamp; nginx -t (đúng binary của nơi chọn) fail thì khôi
# phục backup; -t đạt mà reload fail mọi cách thì GIỮ file mới.
# Idempotent: đủ hết thì không đụng file.
panel_install() {
    sect "Gateway-install: cập nhật gateway public thật (backup + nginx -t gate)"
    command -v python3 >/dev/null 2>&1 || { warn "  Thiếu python3 để sửa gateway an toàn."; panel_install_manual; return 1; }
    local sys_dir="${SYSTEM_NGINX_SITES_DIR:-/etc/nginx/sites-enabled}"
    local sys_candidates=() panel_candidates=() candidates=() kind="" gw_dir=""
    mapfile -t sys_candidates < <(gateway_candidates "$sys_dir")
    mapfile -t panel_candidates < <(gateway_candidates "$PANEL_VHOST_DIR")
    if (( ${#sys_candidates[@]} >= 1 )); then
        candidates=("${sys_candidates[@]}"); kind=system; gw_dir="$sys_dir"
    else
        candidates=("${panel_candidates[@]}"); kind=panel; gw_dir="$PANEL_VHOST_DIR"
    fi
    if (( ${#candidates[@]} != 1 )); then
        warn "  Tìm thấy ${#sys_candidates[@]} gateway nginx hệ thống ($sys_dir) + ${#panel_candidates[@]} vhost panel ($PANEL_VHOST_DIR) khớp $DOMAIN + proxy MER (cần đúng 1 ở nơi ưu tiên)."
        panel_install_manual; return 1
    fi
    local vhost="${candidates[0]}"
    gateway_nginx_vars "$kind"
    if [[ ! -x "$GW_BIN" ]]; then
        warn "  Không thấy $GW_LABEL ($GW_BIN) để test/reload gateway $vhost."
        panel_install_manual; return 1
    fi
    if [[ "$kind" == "system" ]]; then
        info "  Gateway public thật: $vhost (nginx hệ thống $GW_BIN; vhost panel không giữ traffic public — bỏ qua)"
    else
        info "  Gateway public: $vhost (panel aaPanel; không thấy gateway nginx hệ thống)"
    fi
    # Host đích đã nằm ở file khác CÙNG thư mục gateway = thuộc site
    # khác (vd sencibio.*), không cướp. File ở nơi còn lại không giữ
    # traffic public nên không tính xung đột.
    local host other other_real
    while IFS= read -r host; do
        local host_re="${host//./\\.}"
        for other in "$gw_dir"/*; do
            [[ -f "$other" ]] || continue
            [[ "$other" == *.mer-backup-* ]] && continue
            other_real="$(readlink -f "$other" 2>/dev/null || printf '%s' "$other")"
            [[ "$other_real" == "$vhost" ]] && continue
            if grep -Eq "^[[:space:]]*server_name([[:space:]][^;]*)?[[:space:]]${host_re}([[:space:];]|$)" "$other_real" 2>/dev/null; then
                warn "  Host $host đã có trong vhost khác: $other_real"
                panel_install_manual; return 1
            fi
        done
    done < <(panel_install_hosts)
    # Khối ACME listen 80 đủ 14 host: file khác cùng thư mục đã có
    # listen 80 + bất kỳ host đích nào = conflicting server name.
    while IFS= read -r host; do
        local host_re2="${host//./\\.}"
        for other in "$gw_dir"/*; do
            [[ -f "$other" ]] || continue
            [[ "$other" == *.mer-backup-* ]] && continue
            other_real="$(readlink -f "$other" 2>/dev/null || printf '%s' "$other")"
            [[ "$other_real" == "$vhost" ]] && continue
            if grep -Eq '^[[:space:]]*listen[[:space:]]+80([[:space:];]|$)' "$other_real" 2>/dev/null \
               && grep -Eq "^[[:space:]]*server_name([[:space:]][^;]*)?[[:space:]]${host_re2}([[:space:];]|$)" "$other_real" 2>/dev/null; then
                warn "  Host $host đã có khối listen 80 trong vhost khác: $other_real (conflicting server name nếu thêm khối ACME)"
                panel_install_manual; return 1
            fi
        done
    done < <(ssl_all_hosts)
    local all_hosts_csv alias_hosts_csv alias_cert=0
    all_hosts_csv="$(ssl_all_hosts | paste -sd, -)"
    alias_hosts_csv="$(for pre in "${SSL_HOSTS_PREFIXES[@]}"; do printf '%s%s\n' "$pre" "$DOMAIN_ALIAS"; done | paste -sd, -)"
    if declare -F cert_days_left >/dev/null 2>&1 && [[ -n "$(cert_days_left "$DOMAIN_ALIAS")" ]]; then
        alias_cert=1
    fi
    # Tính nội dung mới vào file tạm trước; chưa đụng file gốc.
    local tmp; tmp="$(mktemp)"
    MER_PANEL_VHOST="$vhost" MER_PANEL_ALL_HOSTS="$all_hosts_csv" \
    MER_PANEL_ALIAS_HOSTS="$alias_hosts_csv" MER_PANEL_DOMAIN="$DOMAIN" \
    MER_PANEL_ALIAS="$DOMAIN_ALIAS" MER_PANEL_HTTP_PORT="$HTTP_PORT" \
    MER_PANEL_HTTPS_PORT="$HTTPS_PORT" MER_PANEL_ALIAS_CERT="$alias_cert" \
    MER_PANEL_LE_VOLUME="${LE_VOLUME:-mer-cms_mer-letsencrypt}" python3 - > "$tmp" <<'PYEOF'
import os, re, sys
path = os.environ["MER_PANEL_VHOST"]
all_hosts = os.environ["MER_PANEL_ALL_HOSTS"].split(",")
alias_hosts = os.environ["MER_PANEL_ALIAS_HOSTS"].split(",")
domain = os.environ["MER_PANEL_DOMAIN"]
alias = os.environ["MER_PANEL_ALIAS"]
http_port = os.environ["MER_PANEL_HTTP_PORT"]
https_port = os.environ["MER_PANEL_HTTPS_PORT"]
alias_cert = os.environ.get("MER_PANEL_ALIAS_CERT") == "1"
le_volume = os.environ["MER_PANEL_LE_VOLUME"]
text = open(path, encoding="utf-8", errors="surrogateescape").read()
changed = False

ACME_LOC = (
    "    # MER-ACME-LOC-BEGIN (sinh bởi ssl-auto --panel-install, đừng sửa tay)\n"
    "    location /.well-known/acme-challenge/ {\n"
    "        proxy_pass http://127.0.0.1:" + http_port + ";\n"
    "        proxy_set_header Host $host;\n"
    "    }\n"
    "    # MER-ACME-LOC-END\n"
)
ACME_BLOCK = (
    "# MER-ACME-HTTP-BEGIN (sinh bởi ssl-auto --panel-install, đừng sửa tay)\n"
    "server {\n"
    "    listen 80;\n"
    "    server_name " + " ".join(all_hosts) + ";\n"
    "    location /.well-known/acme-challenge/ {\n"
    "        proxy_pass http://127.0.0.1:" + http_port + ";\n"
    "        proxy_set_header Host $host;\n"
    "    }\n"
    "    location / { return 301 https://$host$request_uri; }\n"
    "}\n"
    "# MER-ACME-HTTP-END\n"
)
ALIAS_BLOCK = (
    "# MER-ALIAS-443-BEGIN (sinh bởi ssl-auto --panel-install, đừng sửa tay)\n"
    "server {\n"
    "    listen 443 ssl http2;\n"
    "    server_name " + " ".join(alias_hosts) + ";\n"
    "    ssl_certificate     /var/lib/docker/volumes/" + le_volume + "/_data/live/" + alias + "/fullchain.pem;\n"
    "    ssl_certificate_key /var/lib/docker/volumes/" + le_volume + "/_data/live/" + alias + "/privkey.pem;\n"
    "    ssl_protocols TLSv1.2 TLSv1.3;\n"
    "    client_max_body_size 25m;\n"
    "    location / {\n"
    "        proxy_pass https://127.0.0.1:" + https_port + ";\n"
    "        proxy_ssl_server_name on;\n"
    "        proxy_ssl_name $host;\n"
    "        proxy_ssl_verify off;\n"
    "        proxy_set_header Host $host;\n"
    "        proxy_set_header X-Real-IP $remote_addr;\n"
    "        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;\n"
    "        proxy_set_header X-Forwarded-Proto https;\n"
    "        proxy_http_version 1.1;\n"
    "        proxy_set_header Upgrade $http_upgrade;\n"
    "        proxy_set_header Connection \"upgrade\";\n"
    "        proxy_read_timeout 3600s;\n"
    "    }\n"
    "}\n"
    "# MER-ALIAS-443-END\n"
)

def server_blocks(t):
    """[(start, end_exclusive, block_text)] cho từng server { ... } cấp ngoài."""
    blocks = []
    for m in re.finditer(r"(?m)^[ \t]*server[ \t]*\{", t):
        depth, i = 0, m.end() - 1
        while i < len(t):
            if t[i] == "{": depth += 1
            elif t[i] == "}":
                depth -= 1
                if depth == 0: break
            i += 1
        blocks.append((m.start(), i + 1, t[m.start():i + 1]))
    return blocks

def in_marker(t, pos, name):
    for m in re.finditer(r"# " + name + r"-BEGIN.*?# " + name + r"-END\n?", t, re.S):
        if m.start() <= pos < m.end():
            return True
    return False

def set_server_name(block, want, drop=()):
    sn = re.search(r"(?m)^([ \t]*server_name[ \t]+)([^;]*)(;)", block)
    if not sn:
        return block, False
    names = [n for n in sn.group(2).split() if n not in drop]
    for h in want:
        if h not in names:
            names.append(h)
    new = sn.group(1) + " ".join(names) + sn.group(3)
    if new == sn.group(0):
        return block, False
    return block[:sn.start()] + new + block[sn.end():], True

# (a) Sửa từng khối server sẵn có (ngoài marker): listen 80 phủ apex ->
#     đủ 14 host + location ACME; listen 443 cert $DOMAIN -> chỉ
#     dev/ws.$DOMAIN, gỡ host .com lỡ đưa vào cert .shop.
has_http80 = False
has_manual_alias443 = False
for start, end, block in reversed(server_blocks(text)):
    if in_marker(text, start, "MER-ACME-HTTP") or in_marker(text, start, "MER-ALIAS-443"):
        continue
    ports = re.findall(r"(?m)^[ \t]*listen[ \t]+(?:\[::\]:)?(\d+)", block)
    sn = re.search(r"(?m)^[ \t]*server_name[ \t]+([^;]*);", block)
    names = sn.group(1).split() if sn else []
    new_block = block
    if "80" in ports and domain in names:
        has_http80 = True
        new_block, _ = set_server_name(new_block, all_hosts)
        loc = re.search(r"(?m)^[ \t]*# MER-ACME-LOC-BEGIN.*?^[ \t]*# MER-ACME-LOC-END\n?", new_block, re.S)
        if loc:
            if loc.group(0) != ACME_LOC:
                new_block = new_block[:loc.start()] + ACME_LOC + new_block[loc.end():]
        else:
            plain = re.search(r"(?m)^[ \t]*location[ \t]+/\.well-known/acme-challenge/[ \t]*\{", new_block)
            if plain:
                depth, i = 0, plain.end() - 1
                while i < len(new_block):
                    if new_block[i] == "{": depth += 1
                    elif new_block[i] == "}":
                        depth -= 1
                        if depth == 0: break
                    i += 1
                if "proxy_pass http://127.0.0.1:" + http_port not in new_block[plain.start():i + 1]:
                    new_block = new_block[:plain.start()] + ACME_LOC.rstrip("\n") + new_block[i + 1:]
            else:
                # Chèn trước dấu } đóng khối server.
                new_block = new_block[:-1].rstrip() + "\n" + ACME_LOC + "}"
    if "443" in ports:
        cert = re.search(r"(?m)^[ \t]*ssl_certificate[ \t]+([^;]*);", block)
        cert_path = cert.group(1) if cert else ""
        if alias in names and ("/live/" + alias + "/") in cert_path:
            has_manual_alias443 = True
        elif domain in names:
            new_block, _ = set_server_name(
                new_block, ["dev." + domain, "ws." + domain], drop=alias_hosts)
    if new_block != block:
        text = text[:start] + new_block + text[end:]
        changed = True

# (b) Khối ACME HTTP marker: chỉ cần khi không có khối listen 80 thật
#     phủ apex; có khối thật thì gỡ marker để tránh trùng server_name.
marker = re.search(r"# MER-ACME-HTTP-BEGIN.*?# MER-ACME-HTTP-END\n?", text, re.S)
if has_http80:
    if marker:
        text = text[:marker.start()] + text[marker.end():]
        changed = True
elif marker:
    if marker.group(0) != ACME_BLOCK:
        text = text[:marker.start()] + ACME_BLOCK + text[marker.end():]
        changed = True
else:
    if text and not text.endswith("\n"): text += "\n"
    text += ACME_BLOCK
    changed = True

# (c) Khối 443 alias marker: chỉ khi cert .com đã tồn tại (trỏ cert
#     chưa có làm nginx -t fail). Cert mất -> gỡ marker.
amarker = re.search(r"# MER-ALIAS-443-BEGIN.*?# MER-ALIAS-443-END\n?", text, re.S)
if alias_cert and not has_manual_alias443:
    if amarker:
        if amarker.group(0) != ALIAS_BLOCK:
            text = text[:amarker.start()] + ALIAS_BLOCK + text[amarker.end():]
            changed = True
    else:
        if text and not text.endswith("\n"): text += "\n"
        text += ALIAS_BLOCK
        changed = True
elif amarker:
    text = text[:amarker.start()] + text[amarker.end():]
    changed = True

sys.stdout.write(text)
sys.exit(0 if changed else 3)
PYEOF
    local rc=$?
    if (( rc != 0 )); then
        rm -f "$tmp"
        if (( rc == 3 )); then
            ok "  Gateway $vhost đã đủ host + khối ACME HTTP 14 host — idempotent, không sửa."
            return 0
        fi
        warn "  Không tính được nội dung gateway mới (python3 lỗi)."
        panel_install_manual; return 1
    fi
    local backup="${vhost}.mer-backup-$(date +%Y%m%d%H%M%S)"
    cp -a "$vhost" "$backup" || { rm -f "$tmp"; warn "  Không backup được $vhost."; panel_install_manual; return 1; }
    info "  Backup gateway gốc: $backup"
    cat "$tmp" > "$vhost"; rm -f "$tmp"
    if ! panel_nginx_test "$kind"; then
        cat "$backup" > "$vhost"
        warn "  $GW_LABEL nginx -t KHÔNG đạt (stderr ở trên) — đã khôi phục backup $backup, không reload."
        panel_install_manual; return 1
    fi
    ok "  $GW_LABEL nginx -t đạt: đã cập nhật host + khối ACME HTTP (listen 80, 14 host) trong $vhost"
    if ! panel_nginx_reload_try "$kind"; then
        # Config hợp lệ (-t đạt) nhưng chưa reload được: GIỮ vhost mới,
        # KHÔNG khôi phục backup (011-011). Restart/reload lần sau nạp
        # config này; ssl-auto vẫn probe tiếp để báo trung thực.
        warn "  Reload $GW_LABEL thất bại mọi cách (stderr ở trên) — GIỮ vhost mới $vhost (config hợp lệ), backup gốc: $backup"
        warn "  Chạy tay để nạp ngay: $GW_BIN -s reload -c $GW_CONF, rồi ./menu.sh vps ssl-auto --panel-install"
        return 1
    fi
    ok "  Đã reload $GW_LABEL. Tiếp tục probe ACME/cấp cert."
}
cmd_ssl_auto() {
    local panel_install_flag=0 arg
    for arg in "$@"; do
        case "$arg" in
            --panel-install) panel_install_flag=1 ;;
            "") ;;
            *) die "ssl-auto: dùng [--panel-install]" ;;
        esac
    done
    require_docker
    sect "SSL tự động hai domain: $DOMAIN + $DOMAIN_ALIAS (14 host)"
    if (( panel_install_flag == 1 )); then
        panel_install || warn "Panel-install chưa xong — tiếp tục ssl-auto thường (probe sẽ chỉ rõ host chưa forward)."
    fi
    local host ip dns_fail=0 probe_fail=()
    sect "1) DNS 14 host"
    while IFS= read -r host; do
        ip="$(getent hosts "$host" 2>/dev/null | awk '{print $1}' | head -n1 || true)"
        if [[ -n "$ip" ]]; then ok "  $host -> $ip"; else err "  $host chưa phân giải DNS"; dns_fail=1; fi
    done < <(ssl_all_hosts)
    (( dns_fail == 0 )) || warn "Host thiếu DNS sẽ fail HTTP-01 — sửa DNS A về VPS trước."
    sect "2) Gateway forward (probe ACME qua HTTP public)"
    for host in "$DOMAIN" "$DOMAIN_ALIAS"; do
        if acme_probe "$host"; then ok "  $host: gateway đã forward về MER nginx (ACME HTTP-01 sẵn sàng)"
        else warn "  $host: probe ACME không khớp — gateway chưa forward host này"; probe_fail+=("$host"); fi
    done
    if (( ${#probe_fail[@]} > 0 )); then
        local vf; vf="$(write_panel_vhost)"
        warn "Gateway chưa forward: ${probe_fail[*]}. Đã sinh sẵn vhost dự phòng: $vf"
        info "  Tự động: ./menu.sh vps ssl-auto --panel-install (sửa đúng gateway nginx hệ thống sites-enabled, ưu tiên hơn vhost aaPanel)."
        info "  Xong chạy lại đúng một lệnh: ./menu.sh vps ssl-auto (hoặc tự động: ./menu.sh vps ssl-auto --panel-install)"
        # Vẫn cấp lineage nào probe đạt; lineage chưa forward để lần sau.
    fi
    sect "3) Cert từng lineage (idempotent, còn >30 ngày bỏ qua)"
    local issued=0 domain
    for domain in "$DOMAIN" "$DOMAIN_ALIAS"; do
        if printf '%s\n' "${probe_fail[@]:-}" | grep -qx "$domain"; then
            warn "  Bỏ qua cấp $domain lần này (gateway chưa forward) — cert hiện tại: $(cert_days_left "$domain" || true) ngày còn lại (rỗng = chưa có)."
            continue
        fi
        if issue_lineage "$domain"; then issued=1; else warn "  Cấp $domain chưa xong (xem lỗi trên)."; fi
    done
    if [[ -n "$(cert_days_left "$DOMAIN_ALIAS")" ]]; then
        if (( panel_install_flag == 1 )); then
            # Pha 2 (011-013): cert .com vừa cấp xong -> thêm khối 443
            # alias vào gateway thật ngay trong cùng lần ssl-auto,
            # trước reload + health cuối.
            sect "3b) Gateway pha 2: khối 443 $DOMAIN_ALIAS sau khi có cert"
            panel_install || warn "Gateway pha 2 chưa xong — chạy lại ./menu.sh vps ssl-auto --panel-install."
        else
            local vf2; vf2="$(write_panel_vhost)"
            info "Cert $DOMAIN_ALIAS đã có — chạy ./menu.sh vps ssl-auto --panel-install để thêm khối 443 $DOMAIN_ALIAS vào gateway thật (file dự phòng: $vf2)."
        fi
    fi
    sect "4) Nạp lại nginx hai lớp + health 14 host"
    recreate_nginx
    reload_panel_nginx
    cmd_health
}

cmd_ssl() {
    local sub="${1:-check}"; shift || true
    case "$sub" in
        init)
            info ">> Cấp chứng chỉ wildcard lần đầu (DNS-01): infra/scripts/init-ssl-wildcard.sh $*"
            bash infra/scripts/init-ssl-wildcard.sh "$@" || die "init-ssl-wildcard.sh thất bại (xem lỗi ở trên)."
            reload_mer_nginx; reload_panel_nginx
            cmd_ssl check
            ;;
        renew)
            info ">> Gia hạn wildcard: infra/scripts/renew-ssl.sh --wildcard"
            info "   (script đó tự reload MER nginx; manage.sh reload thêm panel nginx)"
            bash infra/scripts/renew-ssl.sh --wildcard || die "Gia hạn thất bại. Nếu .env để CERTBOT_DNS_PLUGIN=manual: lineage manual KHÔNG tự gia hạn được — chạy '$0 ssl init' để cấp lại, hoặc đổi sang plugin DNS."
            reload_panel_nginx
            ok "Gia hạn xong."
            ;;
        check)
            bash infra/scripts/renew-ssl.sh --check-all || true
            local cf; cf="$(cert_file_path)"
            if [[ -r "$cf" ]]; then
                sect "Chứng chỉ trong volume ($cf)"
                openssl x509 -noout -issuer -subject -dates -in "$cf" 2>/dev/null | sed 's/^/  /' || true
                openssl x509 -noout -ext subjectAltName -in "$cf" 2>/dev/null | sed 's/^/  /' || true
            fi
            ;;
        auto) cmd_ssl_auto "$@" ;;
        *) die "ssl: dùng init | renew | check | auto [--panel-install]" ;;
    esac
}

# --------------------------------------------------------------------------
# 10. bootstrap — tạo tổ chức + owner đầu tiên từ BOOTSTRAP_* trong .env
# --------------------------------------------------------------------------
cmd_bootstrap() {
    require_docker
    sect "Bootstrap tổ chức đầu tiên"
    local missing=() k
    for k in BOOTSTRAP_ORG_NAME BOOTSTRAP_ADMIN_EMAIL BOOTSTRAP_ADMIN_PASSWORD; do
        env_present "$k" || missing+=("$k")
    done
    if (( ${#missing[@]} > 0 )); then
        die "Thiếu các khoá BOOTSTRAP bắt buộc trong .env: ${missing[*]} (chỉ báo tên khoá). Điền đủ rồi chạy lại — mật khẩu tự đặt trên server, không gửi qua chat."
    fi
    ok "BOOTSTRAP_* bắt buộc đã có mặt (không hiển thị giá trị)."
    info ">> Tạo lại api để bootstrap chạy..."
    up_or_die "tạo lại api" dc up -d --force-recreate api
    info ">> Chờ dòng [bootstrap] trong log api (tối đa ~90s)..."
    local line="" i
    for i in $(seq 1 18); do
        line="$(dc logs --no-color api 2>/dev/null | grep '\[bootstrap\]' | tail -n 2 || true)"
        [[ -n "$line" ]] && break
        sleep 5
    done
    if [[ -z "$line" ]]; then
        warn "Chưa thấy dòng [bootstrap] trong log. Xem trực tiếp: $0 logs api"
        return 1
    fi
    printf '%s\n' "$line" | sed 's/^/  /'
    local org_id
    org_id="$(printf '%s\n' "$line" | grep -oE '[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}' | head -n 1 || true)"
    if [[ -n "$org_id" ]]; then
        sect "Bước tiếp theo (bắt buộc để admin đăng nhập được)"
        info "  1) Ghi vào .env:  NEXT_PUBLIC_MER_ORG_ID=$org_id"
        info "  2) Build lại frontend (NEXT_PUBLIC_* được nhúng lúc build):"
        info "       $0 rebuild frontend"
        info "  3) Mở https://admin.$DOMAIN/login và đăng nhập bằng BOOTSTRAP_ADMIN_EMAIL + mật khẩu đã đặt."
    else
        warn "Không tách được org id từ log — nếu log báo tổ chức đã tồn tại, bootstrap không chạy lại; xem template_admin/docs/runbooks/first-run-bootstrap.md."
    fi
}


# --------------------------------------------------------------------------
# seed-demo — đổ/làm mới dữ liệu demo vào tổ chức demo công khai (mer-demo)
# --------------------------------------------------------------------------
cmd_seed_demo() {
    require_docker
    sect "Seed dữ liệu demo (tổ chức mer-demo, profile large)"
    info ">> Idempotent: chạy lại không nhân đôi; đơn demo được trải lại 90 ngày gần nhất."
    # MER_SEED_ORG_ID cố ý để trống: seed phải vào tổ chức demo riêng,
    # không bao giờ vào tổ chức thật của khách/chủ hệ thống.
    dc run --rm \
        -e MER_SEED_ALLOW_PRODUCTION=yes \
        -e MER_SEED_PROFILE="${MER_SEED_PROFILE:-large}" \
        -e MER_SEED_ORG_ID= \
        migrate pnpm db:seed || die "Seed demo thất bại — xem log phía trên."
    ok "Seed demo xong. Kiểm chứng: https://admin.$DOMAIN/login?demo=1 (dashboard có số liệu)."
}

# 034: bản backup-full mới nhất ĐÃ HOÀN CHỈNH — thư mục *.incomplete
# (backup dở dang bị đổi tên) không bao giờ được chọn làm "mới nhất"
# cho restore/verify/offsite.
latest_full_backup_dir() {
    local root d
    for root in "$(FULL_BACKUP_ROOT)" "$PROJECT_DIR/backups/full"; do
        [[ -d "$root" ]] || continue
        while IFS= read -r d; do
            [[ -d "$d" ]] || continue
            [[ "$d" == *.incomplete ]] && continue
            printf '%s' "$d"; return 0
        done < <(ls -1dt "$root"/mer-full-* 2>/dev/null || true)
    done
    printf ''
}
# Kiểm uploads.tar.gz: đọc được toàn bộ mục + không có đường dẫn
# tuyệt đối/../ (chống tar path traversal khi giải nén restore).
# In số mục qua biến TAR_ENTRY_COUNT.
TAR_ENTRY_COUNT=0
verify_uploads_tar() {
    local file="$1" listing entry
    listing="$(tar -tzf "$file" 2>/dev/null)" || return 1
    TAR_ENTRY_COUNT=0
    while IFS= read -r entry; do
        [[ -n "$entry" ]] || continue
        TAR_ENTRY_COUNT=$((TAR_ENTRY_COUNT + 1))
        case "$entry" in
            /*|../*|*/../*|*/..) err "uploads.tar.gz chứa đường dẫn nguy hiểm: $entry"; return 1 ;;
        esac
    done <<< "$listing"
    return 0
}

# --------------------------------------------------------------------------
# 11. backup / backups / restore
# --------------------------------------------------------------------------
cmd_backup() {
    ensure_db_running
    warn_backup_dir_fs
    [[ "$MER_ENV" == "local" ]] && info ">> Local: chỉ backup DB container local ($PG_DB) — không đụng DB dev từ xa/production."
    mkdir -p "$BACKUP_DIR" 2>/dev/null || die "Không tạo được thư mục sao lưu: $BACKUP_DIR"
    local ts file
    ts="$(date +%Y%m%d-%H%M%S)"
    file="$BACKUP_DIR/mer-$ts.sql.gz"
    info ">> pg_dump $PG_DB (qua container db) -> $file"
    local dump_err; dump_err="$(mktemp "${TMPDIR:-/tmp}/mer-pgdump.XXXXXX")"
    if ! dc exec -T db pg_dump --clean --if-exists -U "$PG_USER" -d "$PG_DB" 2>"$dump_err" | gzip -c > "$file"; then
        rm -f "$file"
        err "pg_dump thất bại — đã xoá file dở. Lỗi thật:"
        tail -n 10 "$dump_err" >&2 || true
        rm -f "$dump_err"
        die "Kiểm tra container db: $0 ps (local: ./menu.sh local status)"
    fi
    rm -f "$dump_err"
    [[ -s "$file" ]] || { rm -f "$file"; die "File sao lưu rỗng — coi như thất bại, đã xoá."; }
    gzip -t "$file" 2>/dev/null || { rm -f "$file"; die "File sao lưu hỏng (gzip -t lỗi) — đã xoá, không giữ bản hỏng."; }
    if ! ( cd "$BACKUP_DIR" && sha256sum "$(basename "$file")" > "$(basename "$file").sha256" ); then
        die "Đã dump $file nhưng KHÔNG ghi được .sha256 — coi như backup chưa hoàn chỉnh, kiểm tra disk/quyền $BACKUP_DIR rồi chạy lại."
    fi
    ok "Đã sao lưu: $file ($(du -h "$file" | cut -f1), gzip OK, có .sha256)"
    # Xoay vòng: chỉ giữ $BACKUP_KEEP bản mới nhất theo mẫu tên của chính script
    local -a files=()
    mapfile -t files < <(ls -1t "$BACKUP_DIR"/mer-*.sql.gz 2>/dev/null || true)
    if (( ${#files[@]} > BACKUP_KEEP )); then
        local old
        for old in "${files[@]:BACKUP_KEEP}"; do
            info "  Xoá bản cũ quá hạn giữ: $old"
            rm -f "$old" "$old.sha256"
        done
    fi
    LAST_BACKUP_FILE="$file"
}

cmd_backups() {
    sect "Các bản sao lưu trong $BACKUP_DIR (giữ tối đa $BACKUP_KEEP bản)"
    if ls "$BACKUP_DIR"/mer-*.sql.gz >/dev/null 2>&1; then
        ls -1t "$BACKUP_DIR"/mer-*.sql.gz | while IFS= read -r f; do
            printf '  %s  (%s)\n' "$f" "$(du -h "$f" | cut -f1)"
        done
    else
        info "  (chưa có bản nào — chạy: $0 backup)"
    fi
}

cmd_restore() {
    local file="${1:-}"
    ensure_db_running
    [[ -n "$file" && -f "$file" ]] || die "restore: cần đường dẫn file sao lưu tồn tại. Xem danh sách: $0 backups"
    case "$file" in *.sql.gz) : ;; *) die "restore: chỉ nhận file .sql.gz do '$0 backup' tạo ra." ;; esac
    gzip -t "$file" 2>/dev/null || die "restore: file hỏng (gzip -t lỗi): $file"
    if [[ -f "$file.sha256" ]]; then
        ( cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256" >/dev/null ) \
            || die "restore: sha256 không khớp — file đã bị sửa/hỏng, KHÔNG khôi phục: $file"
        ok "sha256 khớp."
    fi
    sect "KHÔI PHỤC DATABASE từ $file"
    warn "Thao tác này GHI ĐÈ dữ liệu hiện tại của database $PG_DB."
    if [[ "${MER_RESTORE_CONFIRMED:-0}" != "1" ]]; then
        confirm_typed "restore" "Để an toàn, script sẽ tự sao lưu trạng thái hiện tại TRƯỚC khi khôi phục." || { info "Đã huỷ."; return 0; }
    fi
    if [[ "${MER_RESTORE_SKIP_PREBACKUP:-0}" != "1" ]]; then
        cmd_backup
    fi
    local pre="${LAST_BACKUP_FILE:-(đã có bản backup-full trước đó)}"
    # Dừng các dịch vụ ghi dữ liệu trong lúc khôi phục để không có
    # ghi xen giữa chừng; db/nginx giữ nguyên. Bật lại ngay sau, kể
    # cả khi khôi phục lỗi (stack phải sống để còn xử lý tiếp).
    info ">> Dừng api/realtime/worker/web/frontend trong lúc khôi phục..."
    dc stop api realtime worker web frontend >/dev/null 2>&1 || true
    info ">> Đang khôi phục (bản trước-khôi-phục: $pre)..."
    local rc=0
    gunzip -c "$file" | dc exec -T db psql -q -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$PG_DB" >/dev/null || rc=$?
    info ">> Bật lại api/realtime/worker/web/frontend..."
    local up_rc=0
    dc up -d api realtime worker web frontend || up_rc=$?
    if (( rc == 0 && up_rc != 0 )); then
        die "DB đã khôi phục nhưng bật lại dịch vụ THẤT BẠI (mã $up_rc) — stack chưa sống, kiểm tra: $0 ps ; bản trước-khôi-phục: $pre"
    fi
    if (( rc == 0 )); then
        ok "Khôi phục xong. Nên chạy: $0 health"
    else
        die "Khôi phục LỖI giữa chừng — database có thể đang dở dang. Bản trước-khôi-phục: $pre"
    fi
}

# Kiểm chứng bản sao lưu bằng cách khôi phục thử vào database tạm
# DUY NHẤT cho lần chạy này (mer_restore_test_<epoch>_<pid>_<rand>)
# rồi xoá: backup chưa restore thử chưa tính là backup. 034: tên cố
# định cũ đụng nhau khi chạy song song/cron và nguy hiểm nếu PG_DB
# trùng tên drill; stderr restore không còn bị nuốt; có timeout;
# đếm bảng phải là số > 0 mới tính thành công; uploads.tar.gz của
# backup-full cũng được kiểm toàn vẹn + chống path traversal.
DRILL_DB=""
cleanup_drill_db() {
    [[ -n "$DRILL_DB" ]] || return 0
    # Chỉ xoá đúng DB drill của chính lần chạy này (tiền tố đã validate).
    case "$DRILL_DB" in mer_restore_test_*) : ;; *) return 0 ;; esac
    dc exec -T db psql -q -U "$PG_USER" -d postgres \
        -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '$DRILL_DB' AND pid <> pg_backend_pid()" \
        -c "DROP DATABASE IF EXISTS \"$DRILL_DB\"" >/dev/null 2>&1 || true
    DRILL_DB=""
}
cmd_backup_verify() {
    local file="${1:-}" dir=""
    ensure_db_running
    if [[ -n "$file" && -d "$file" ]]; then
        dir="$file"
        # Thư mục backup-full: kiểm checksum TOÀN BỘ (db+uploads+env+
        # manifest) trước khi khôi phục thử DB — bản thiếu/hỏng
        # SHA256SUMS là bản dở dang, fail-closed.
        [[ "$dir" == *.incomplete ]] && die "backup-verify: $dir là bản dở dang (.incomplete) — không dùng."
        [[ -f "$dir/SHA256SUMS" ]] || die "backup-verify: $dir thiếu SHA256SUMS — bản backup dở dang, không dùng."
        ( cd "$dir" && sha256sum -c SHA256SUMS >/dev/null ) \
            || die "backup-verify: SHA256SUMS không khớp — bản backup hỏng/bị sửa: $dir"
        ok "SHA256SUMS toàn bộ khớp."
        if [[ -f "$dir/uploads.tar.gz" ]]; then
            verify_uploads_tar "$dir/uploads.tar.gz" \
                || die "backup-verify: uploads.tar.gz hỏng hoặc chứa đường dẫn nguy hiểm: $dir/uploads.tar.gz"
            ok "uploads.tar.gz toàn vẹn: $TAR_ENTRY_COUNT mục, không path traversal."
        else
            warn "backup-verify: $dir không có uploads.tar.gz — chỉ kiểm chứng được DB."
        fi
        file="$dir/db.sql.gz"
    fi
    if [[ -z "$file" ]]; then
        local latest_dir; latest_dir="$(latest_full_backup_dir)"
        local -a candidates=()
        [[ -n "$latest_dir" && -f "$latest_dir/db.sql.gz" ]] && candidates+=("$latest_dir/db.sql.gz")
        local plain
        plain="$(ls -1t "$BACKUP_DIR"/mer-*.sql.gz "$PROJECT_DIR"/backups/mer-*.sql.gz 2>/dev/null | head -1 || true)"
        [[ -n "$plain" ]] && candidates+=("$plain")
        if (( ${#candidates[@]} > 0 )); then
            file="$(ls -1t "${candidates[@]}" 2>/dev/null | head -1 || true)"
        fi
        # Chọn theo thư mục full mới nhất thì kiểm luôn uploads của nó.
        if [[ -n "$latest_dir" && "$file" == "$latest_dir/db.sql.gz" && -f "$latest_dir/uploads.tar.gz" ]]; then
            ( cd "$latest_dir" && sha256sum -c SHA256SUMS >/dev/null 2>&1 ) \
                || die "backup-verify: SHA256SUMS của $latest_dir không khớp — bản backup hỏng/bị sửa."
            verify_uploads_tar "$latest_dir/uploads.tar.gz" \
                || die "backup-verify: uploads.tar.gz hỏng hoặc chứa đường dẫn nguy hiểm: $latest_dir/uploads.tar.gz"
            ok "Backup-full mới nhất ($latest_dir): SHA256SUMS khớp, uploads.tar.gz $TAR_ENTRY_COUNT mục."
        fi
    fi
    [[ -n "$file" && -f "$file" ]] || die "backup-verify: không có file sao lưu. Chạy: $0 backup"
    gzip -t "$file" 2>/dev/null || die "backup-verify: file hỏng (gzip -t lỗi): $file"
    if [[ -f "$file.sha256" ]]; then
        ( cd "$(dirname "$file")" && sha256sum -c "$(basename "$file").sha256" >/dev/null ) \
            || die "backup-verify: sha256 không khớp — file đã bị sửa/hỏng: $file"
        ok "sha256 khớp."
    else
        warn "backup-verify: $file không có .sha256 (bản cũ) — vẫn restore thử, nhưng nên tạo bản backup mới có checksum."
    fi
    # Dump plain-SQL của pg_dump luôn có header này; thiếu = sai file/
    # sai định dạng, dừng trước khi tạo DB drill.
    if ! ( set +o pipefail; gunzip -c "$file" 2>/dev/null | head -n 30 ) | grep -q "PostgreSQL database dump"; then
        die "backup-verify: $file không phải pg_dump plain-SQL (thiếu header) — không restore thử."
    fi
    local timeout_s="${MER_BACKUP_VERIFY_TIMEOUT_S:-1800}"
    [[ "$timeout_s" =~ ^[0-9]+$ ]] && (( timeout_s > 0 )) || die "backup-verify: MER_BACKUP_VERIFY_TIMEOUT_S phải là số giây dương (nhận: $timeout_s)"
    DRILL_DB="mer_restore_test_$(date +%s)_$$_$RANDOM"
    [[ "$DRILL_DB" =~ ^mer_restore_test_[0-9_]+$ ]] || die "backup-verify: tên DB drill không hợp lệ: $DRILL_DB"
    if [[ "$DRILL_DB" == "$PG_DB" || "$PG_DB" == mer_restore_test_* ]]; then
        DRILL_DB=""
        die "backup-verify: PG_DB ($PG_DB) trùng mẫu DB drill — dừng để tuyệt đối không chạm database thật."
    fi
    trap cleanup_drill_db EXIT INT TERM
    info ">> Khôi phục thử $file vào database tạm $DRILL_DB (timeout ${timeout_s}s, DB thật $PG_DB không bị chạm)..."
    dc exec -T db psql -q -U "$PG_USER" -d postgres \
        -c "CREATE DATABASE \"$DRILL_DB\"" >/dev/null \
        || die "backup-verify: không tạo được database tạm $DRILL_DB."
    local errf rc=0
    errf="$(mktemp "${TMPDIR:-/tmp}/mer-verify.XXXXXX")"
    # timeout không gọi được bash function dc nên gọi thẳng docker compose.
    if command -v timeout >/dev/null 2>&1; then
        gunzip -c "$file" | timeout "$timeout_s" env COMPOSE_BAKE=true docker compose "${COMPOSE_FILES[@]}" exec -T db psql -q -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$DRILL_DB" >/dev/null 2>"$errf" || rc=$?
    else
        warn "Không có lệnh timeout trên máy này — restore thử không giới hạn thời gian."
        gunzip -c "$file" | dc exec -T db psql -q -v ON_ERROR_STOP=1 -U "$PG_USER" -d "$DRILL_DB" >/dev/null 2>"$errf" || rc=$?
    fi
    if (( rc != 0 )); then
        err "backup-verify: khôi phục thử THẤT BẠI (mã $rc$([[ $rc == 124 ]] && echo ', quá timeout')). Lỗi thật (15 dòng cuối):"
        tail -n 15 "$errf" >&2 || true
        rm -f "$errf"
        cleanup_drill_db; trap - EXIT INT TERM
        die "Bản sao lưu không dùng được: $file"
    fi
    rm -f "$errf"
    local tables
    tables="$(dc exec -T db psql -tA -U "$PG_USER" -d "$DRILL_DB" \
        -c "SELECT count(*) FROM information_schema.tables WHERE table_schema='public'" 2>/dev/null || echo '')"
    cleanup_drill_db; trap - EXIT INT TERM
    if [[ ! "$tables" =~ ^[0-9]+$ ]] || (( tables == 0 )); then
        die "backup-verify: restore xong nhưng không đếm được bảng public (kết quả: '${tables:-rỗng}') — coi như THẤT BẠI, bản sao lưu không chứng minh được: $file"
    fi
    ok "Khôi phục thử THÀNH CÔNG: $tables bảng trong DB tạm (đã xoá DB tạm). Bản sao lưu dùng được."
}

# Cài lịch sao lưu tự động hằng ngày 02:30 qua cron của user hiện tại.
cmd_backup_schedule() {
    if is_wsl; then
        warn "Đang ở WSL/Windows: cron chỉ chạy khi Windows + WSL đang bật (và service cron chạy) — lịch backup thật nên cài TRÊN VPS: ssh vào VPS rồi chạy ./menu.sh schedule."
        warn "Muốn hẹn giờ trên Windows thay cron (tự tạo, script không tự tạo): Task Scheduler > Create Task > Action: wsl.exe -d <Distro> -e bash -lc \"cd ~/www/MER && bash menu.sh backup\"."
    fi
    command -v crontab >/dev/null 2>&1 || die "Không thấy crontab trên máy này — cài cron (Ubuntu/WSL: sudo apt install cron && sudo service cron start) hoặc cài lịch trên VPS."
    local line="30 2 * * * cd $PROJECT_DIR && MER_ENV=$MER_ENV bash manage.sh backup-full >> $BACKUP_DIR/backup-cron.log 2>&1 # mer-backup"
    local vline="15 3 * * 0 cd $PROJECT_DIR && MER_ENV=$MER_ENV bash manage.sh backup-verify >> $BACKUP_DIR/backup-cron.log 2>&1 # mer-backup-verify"
    mkdir -p "$BACKUP_DIR" 2>/dev/null || true
    local cur; cur="$(crontab -l 2>/dev/null || true)"
    if printf '%s\n' "$cur" | grep -q "# mer-backup$"; then
        # Nâng cấp dòng cron cũ (backup DB-only) lên backup-full tại chỗ.
        cur="$(printf '%s\n' "$cur" | grep -v "# mer-backup$" || true)"
        cur="$(printf '%s\n%s\n' "$cur" "$line")"
        ok "Đã nâng lịch sao lưu lên backup-full (02:30 hằng ngày)."
    else
        cur="$(printf '%s\n%s\n' "$cur" "$line")"
        ok "Đã cài lịch sao lưu tự động 02:30 hằng ngày (backup-full). Log: $BACKUP_DIR/backup-cron.log"
    fi
    if ! printf '%s\n' "$cur" | grep -q "# mer-backup-verify$"; then
        cur="$(printf '%s\n%s\n' "$cur" "$vline")"
        ok "Đã cài lịch khôi phục thử hằng tuần (Chủ nhật 03:15)."
    fi
    printf '%s\n' "$cur" | sed '/^$/d' | crontab - || die "Không ghi được crontab (WSL: thử sudo service cron start; lịch thật nên ở VPS)."
    crontab -l 2>/dev/null | grep "mer-backup" || true
}

# --------------------------------------------------------------------------
# 11b. backup-full / restore-full — chống sập toàn diện
# Một bản = thư mục $BACKUP_DIR/full/mer-full-<ts>/ gồm:
#   db.sql.gz       pg_dump --clean (qua cmd_backup, có .sha256 riêng)
#   uploads.tar.gz  toàn bộ hình ảnh/uploads (bind-mount ngoài repo)
#   env.backup      bản sao .env (CHỨA SECRET, chmod 600, không commit)
#   manifest.txt    thời gian/host/env/commit code/branch/domain
#   SHA256SUMS      checksum mọi file trên
# Sập container -> restart policy + up. Mất volume DB/uploads -> restore
# -full. Mất cả VPS -> chỉ cứu được nếu có bản NGOÀI máy (offsite hook).
# --------------------------------------------------------------------------
FULL_BACKUP_ROOT() { printf '%s/full' "$BACKUP_DIR"; }

# Xoay vòng backup-full: giữ mọi bản trong KEEP_DAYS ngày + bản mới
# nhất của mỗi tuần ISO trong KEEP_WEEKS tuần; KHÔNG bao giờ xoá bản
# mới nhất. MER_BACKUP_PRUNE_DRY_RUN=1 chỉ in, không xoá (để test).
backup_full_prune() {
    local root; root="$(FULL_BACKUP_ROOT)"
    [[ -d "$root" ]] || return 0
    # Guard rm -rf: root phải đúng dạng .../full, không bao giờ là / hay rỗng.
    case "$root" in */full) : ;; *) warn "backup prune: thư mục gốc lạ ($root) — bỏ qua prune."; return 0 ;; esac
    local -a dirs=()
    mapfile -t dirs < <(ls -1d "$root"/mer-full-* 2>/dev/null | sort -r || true)
    (( ${#dirs[@]} <= 1 )) && return 0
    local now; now="$(date +%s)"
    local -A week_kept=()
    local i d base ts epoch age_days week keep
    for i in "${!dirs[@]}"; do
        d="${dirs[$i]}"; base="$(basename "$d")"
        # Bản dở dang giữ lại để người vận hành xem/xoá tay, prune không đụng.
        [[ "$base" == *.incomplete ]] && continue
        case "$d" in "$root"/mer-full-*) : ;; *) continue ;; esac
        ts="${base#mer-full-}"; ts="${ts%%-pre-restore*}"; ts="${ts%%-pre-update*}"
        # mer-full-YYYYMMDD-HHMMSS -> epoch (bản tên lạ: giữ, không xoá)
        epoch="$(date -d "${ts:0:4}-${ts:4:2}-${ts:6:2} ${ts:9:2}:${ts:11:2}:${ts:13:2}" +%s 2>/dev/null || echo "")"
        [[ -z "$epoch" ]] && continue
        age_days=$(( (now - epoch) / 86400 ))
        week="$(date -d "@$epoch" +%G-%V 2>/dev/null || echo "?")"
        keep=0
        (( i == 0 )) && keep=1                                   # mới nhất: bất khả xâm phạm
        (( age_days <= BACKUP_FULL_KEEP_DAYS )) && keep=1
        if (( age_days <= BACKUP_FULL_KEEP_WEEKS * 7 )) && [[ -z "${week_kept[$week]:-}" ]]; then
            keep=1; week_kept[$week]=1                           # mới nhất của tuần đó
        fi
        if (( keep == 0 )); then
            if [[ "${MER_BACKUP_PRUNE_DRY_RUN:-0}" == "1" ]]; then
                info "  [dry-run] sẽ xoá backup-full quá hạn: $d"
            else
                info "  Xoá backup-full quá hạn giữ: $d"
                rm -rf -- "$d"
            fi
        fi
    done
}

# Đẩy 1 bản backup-full ra ngoài máy qua hook MER_BACKUP_OFFSITE_CMD
# (shell hoặc .env). Mặc định tắt: không bịa credential/đích đến.
# Lệnh nhận đường dẫn qua biến MER_BACKUP_PATH, vd:
#   MER_BACKUP_OFFSITE_CMD='rclone copy "$MER_BACKUP_PATH" remote:mer-backups/'
#   MER_BACKUP_OFFSITE_CMD='rsync -a "$MER_BACKUP_PATH" user@host:/backups/mer/'
cmd_backup_offsite() {
    local dir="${1:-}"
    if [[ -z "$dir" ]]; then
        dir="$(latest_full_backup_dir)"
    fi
    [[ -n "$dir" && -d "$dir" && "$dir" != *.incomplete ]] || die "backup-offsite: không có bản backup-full hoàn chỉnh nào. Chạy: $0 backup-full"
    local hook="${MER_BACKUP_OFFSITE_CMD:-$(env_get MER_BACKUP_OFFSITE_CMD)}"
    if [[ -z "$hook" ]]; then
        warn "Chưa cấu hình offsite (MER_BACKUP_OFFSITE_CMD trống)."
        warn "Backup hiện CHỈ nằm trên máy này ($BACKUP_DIR) — mất VPS/ổ đĩa là mất cả backup."
        warn "Đặt trong .env một lệnh đẩy ra ngoài (rclone/rsync/S3), vd:"
        warn "  MER_BACKUP_OFFSITE_CMD=rclone copy \"\$MER_BACKUP_PATH\" remote:mer-backups/"
        return 1
    fi
    info ">> Đẩy backup ra ngoài máy: $dir"
    if MER_BACKUP_PATH="$dir" bash -c "$hook"; then
        ok "Offsite xong: $dir"
    else
        die "Offsite THẤT BẠI — bản local vẫn còn: $dir. Kiểm tra lệnh/credential offsite."
    fi
}

cmd_backup_full() {
    local label="${1:-}"
    # Nhãn đi thẳng vào tên thư mục: chặn path traversal/ký tự lạ.
    if [[ -n "$label" && ! "$label" =~ ^[A-Za-z0-9_-]+$ ]]; then
        die "backup-full: nhãn chỉ gồm chữ/số/-/_ (nhận: $label)"
    fi
    ensure_db_running
    warn_backup_dir_fs
    [[ "$MER_ENV" == "local" ]] && info ">> Backup LOCAL (DB container local + uploads local). Backup production thật + lịch tự động: chạy trên VPS."
    local root; root="$(FULL_BACKUP_ROOT)"
    mkdir -p "$root" 2>/dev/null || die "Không tạo được thư mục sao lưu: $root"
    local ts dir
    ts="$(date +%Y%m%d-%H%M%S)"
    dir="$root/mer-full-$ts${label:+-$label}"
    [[ -e "$dir" ]] && dir="$dir-$$"
    mkdir -p "$dir" || die "Không tạo được: $dir"
    chmod 700 "$dir" 2>/dev/null || true
    sect "BACKUP TOÀN DIỆN -> $dir"
    # 1) Database (tái sử dụng cmd_backup: pg_dump+gzip+sha256+xoay vòng DB-only)
    cmd_backup
    mv "$LAST_BACKUP_FILE" "$dir/db.sql.gz" || die "Không đưa được bản DB vào $dir"
    rm -f "$LAST_BACKUP_FILE.sha256"
    ( cd "$dir" && sha256sum db.sql.gz > db.sql.gz.sha256 )
    # 2) Hình ảnh / uploads
    if [[ -d "$UPLOADS_DIR" ]]; then
        info ">> Nén uploads: $UPLOADS_DIR"
        if ! tar -czf "$dir/uploads.tar.gz" -C "$(dirname "$UPLOADS_DIR")" "$(basename "$UPLOADS_DIR")"; then
            # Đổi tên .incomplete để restore-full/latest không chọn nhầm
            # bản dở dang (chưa có SHA256SUMS) làm bản mới nhất.
            mv "$dir" "$dir.incomplete" 2>/dev/null || true
            die "Nén uploads thất bại — bản dở dang đã đổi tên $dir.incomplete (không dùng để restore)."
        fi
    else
        warn "Thư mục uploads không tồn tại ($UPLOADS_DIR) — ghi nhận trống trong manifest."
        tar -czf "$dir/uploads.tar.gz" --files-from /dev/null
    fi
    if ! verify_uploads_tar "$dir/uploads.tar.gz"; then
        mv "$dir" "$dir.incomplete" 2>/dev/null || true
        die "uploads.tar.gz vừa tạo đã hỏng/chứa đường dẫn nguy hiểm — bản dở dang đã đổi tên $dir.incomplete (không dùng để restore)."
    fi
    info "  uploads.tar.gz toàn vẹn: $TAR_ENTRY_COUNT mục."
    # 3) .env (secret: 600, chỉ nằm trong thư mục backup 700)
    if [[ -f "$ENV_FILE" ]]; then
        cp "$ENV_FILE" "$dir/env.backup" && chmod 600 "$dir/env.backup"
        warn "env.backup CHỨA SECRET — không commit git, không gửi qua chat, giữ quyền 600."
    else
        warn "Không có .env để sao lưu."
    fi
    [[ -f "$PROJECT_DIR/.env.local" ]] && cp "$PROJECT_DIR/.env.local" "$dir/env.local.backup" && chmod 600 "$dir/env.local.backup"
    # 4) Manifest + checksum toàn bộ
    {
        echo "created_at=$(date -Is)"
        echo "host=$(hostname 2>/dev/null || echo unknown)"
        echo "env=$MER_ENV"
        echo "project_dir=$PROJECT_DIR"
        echo "git_commit=$(git rev-parse HEAD 2>/dev/null || echo unknown)"
        echo "git_branch=$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo unknown)"
        echo "domain=$DOMAIN"
        echo "uploads_dir=$UPLOADS_DIR"
        echo "compose_files=${COMPOSE_FILES[*]}"
        echo "label=${label:-manual}"
    } > "$dir/manifest.txt"
    if ! ( cd "$dir" && sha256sum db.sql.gz uploads.tar.gz manifest.txt \
        $( [[ -f env.backup ]] && echo env.backup ) \
        $( [[ -f env.local.backup ]] && echo env.local.backup ) > SHA256SUMS ); then
        mv "$dir" "$dir.incomplete" 2>/dev/null || true
        die "Không ghi được SHA256SUMS — bản dở dang đã đổi tên $dir.incomplete (không dùng để restore)."
    fi
    ok "Backup toàn diện xong: $dir ($(du -sh "$dir" | cut -f1))"
    LAST_FULL_BACKUP_DIR="$dir"
    backup_full_prune
    # Offsite: có hook thì đẩy luôn; chưa có thì cảnh báo rõ (không chặn).
    if [[ -n "${MER_BACKUP_OFFSITE_CMD:-$(env_get MER_BACKUP_OFFSITE_CMD)}" ]]; then
        cmd_backup_offsite "$dir" || warn "Backup local đã xong nhưng offsite lỗi — xử lý sớm, đừng để mất lớp bảo vệ ngoài máy."
    else
        warn "Chưa cấu hình offsite: bản này chỉ nằm trên máy này. Mất VPS = mất backup. Xem: $0 backup-offsite"
    fi
}

cmd_backups_full() {
    local root; root="$(FULL_BACKUP_ROOT)"
    sect "Backup toàn diện trong $root (giữ ${BACKUP_FULL_KEEP_DAYS} ngày + ${BACKUP_FULL_KEEP_WEEKS} tuần)"
    if ls -d "$root"/mer-full-* >/dev/null 2>&1; then
        local d incomplete=0
        for d in $(ls -1dt "$root"/mer-full-*); do
            if [[ "$d" == *.incomplete ]]; then incomplete=$((incomplete + 1)); continue; fi
            printf '  %s  (%s)  commit %s\n' "$d" "$(du -sh "$d" | cut -f1)" \
                "$(grep -E '^git_commit=' "$d/manifest.txt" 2>/dev/null | cut -d= -f2 | cut -c1-8 || echo '?')"
        done
        (( incomplete > 0 )) && warn "Có $incomplete thư mục *.incomplete (backup dở dang, không dùng để restore) — xem/xoá tay khi chắc chắn."
    else
        info "  (chưa có bản nào — chạy: $0 backup-full)"
    fi
    cmd_backups
}

cmd_restore_full() {
    local dir="${1:-}"
    ensure_db_running
    if [[ -z "$dir" || "$dir" == "latest" ]]; then
        dir="$(latest_full_backup_dir)"
    fi
    [[ -n "$dir" && -d "$dir" && -f "$dir/db.sql.gz" && "$dir" != *.incomplete ]] \
        || die "restore-full: cần thư mục backup-full hoàn chỉnh (không phải .incomplete). Xem danh sách: $0 backups-full"
    sect "KHÔI PHỤC TOÀN DIỆN từ $dir"
    [[ -f "$dir/manifest.txt" ]] && sed 's/^/  /' "$dir/manifest.txt"
    if [[ -f "$dir/SHA256SUMS" ]]; then
        ( cd "$dir" && sha256sum -c SHA256SUMS >/dev/null ) \
            || die "restore-full: SHA256SUMS không khớp — bản backup hỏng/bị sửa, KHÔNG khôi phục."
        ok "Checksum toàn bộ khớp."
    else
        die "restore-full: bản backup thiếu SHA256SUMS — coi như dở dang/hỏng, KHÔNG khôi phục (fail-closed). Chọn bản khác: $0 backups-full"
    fi
    gzip -t "$dir/db.sql.gz" 2>/dev/null || die "restore-full: db.sql.gz hỏng."
    if [[ -f "$dir/uploads.tar.gz" ]]; then
        verify_uploads_tar "$dir/uploads.tar.gz" \
            || die "restore-full: uploads.tar.gz hỏng hoặc chứa đường dẫn nguy hiểm — KHÔNG khôi phục."
    fi
    warn "GHI ĐÈ database + uploads hiện tại. .env KHÔNG tự ghi đè (hỏi riêng ở cuối)."
    confirm_typed "restore-full" "Script tự backup-full trạng thái hiện tại TRƯỚC khi khôi phục." \
        || { info "Đã huỷ."; return 0; }
    cmd_backup_full "pre-restore"
    local pre="$LAST_FULL_BACKUP_DIR"
    # Uploads: giải nén ra tạm rồi chép đè (không rm -rf thư mục thật).
    if [[ -f "$dir/uploads.tar.gz" ]]; then
        local tmp; tmp="$(mktemp -d "${TMPDIR:-/tmp}/mer-restore-uploads.XXXXXX")"
        if tar -xzf "$dir/uploads.tar.gz" -C "$tmp"; then
            mkdir -p "$UPLOADS_DIR"
            local src="$tmp/$(basename "$UPLOADS_DIR")"
            if [[ ! -d "$src" ]]; then
                # Backup tạo ở máy có basename uploads khác (vd local
                # "uploads" vs VPS "mer-uploads"): tar chứa đúng 1 thư
                # mục gốc — dùng nó, tránh chép lồng uploads/mer-uploads/.
                local -a tops=()
                mapfile -t tops < <(find "$tmp" -mindepth 1 -maxdepth 1 -type d)
                if (( ${#tops[@]} == 1 )); then src="${tops[0]}"; else src="$tmp"; fi
            fi
            if ! cp -a "$src"/. "$UPLOADS_DIR"/; then
                rm -rf -- "$tmp"
                die "Chép uploads vào $UPLOADS_DIR thất bại — DỪNG trước khi ghi đè DB. Uploads có thể dở dang; bản trước-khôi-phục: $pre"
            fi
            ok "Đã khôi phục uploads vào $UPLOADS_DIR (bản trước: $pre)"
        else
            rm -rf -- "$tmp"
            die "Giải nén uploads thất bại — DỪNG trước khi ghi đè DB, uploads/DB hiện tại giữ nguyên. Bản trước-khôi-phục: $pre"
        fi
        rm -rf -- "$tmp"
    fi
    # Database (đã xác nhận + đã backup-full: bỏ qua bước lặp trong cmd_restore)
    MER_RESTORE_CONFIRMED=1 MER_RESTORE_SKIP_PREBACKUP=1 cmd_restore "$dir/db.sql.gz"
    # .env: chỉ ghi đè khi người vận hành gõ đúng từ xác nhận riêng.
    if [[ -f "$dir/env.backup" ]]; then
        if confirm_typed "restore-env" "Khôi phục cả .env từ bản backup? (chứa secret của thời điểm backup; Enter = giữ .env hiện tại)"; then
            cp "$ENV_FILE" "$ENV_FILE.before-restore-$(date +%Y%m%d-%H%M%S)" 2>/dev/null || true
            cp "$dir/env.backup" "$ENV_FILE" && chmod 600 "$ENV_FILE"
            ok "Đã khôi phục .env (bản cũ giữ cạnh đó dạng .env.before-restore-*)."
            warn "Đổi .env xong nên restart stack: $0 restart"
        else
            info "Giữ nguyên .env hiện tại."
        fi
    fi
    local commit; commit="$(grep -E '^git_commit=' "$dir/manifest.txt" 2>/dev/null | cut -d= -f2 || true)"
    info "Code tại thời điểm backup: ${commit:-không rõ}. Nếu migration không tương thích ngược với code hiện tại,"
    info "rollback code về đúng commit đó (git checkout $commit) rồi up lại — script không tự reset code."
    if [[ "$MER_ENV" == "vps" ]] && ! cmd_health; then
        err "Restore đã ghi dữ liệu nhưng health CHƯA đạt — không tính là xong. Bản trước-khôi-phục: $pre"
        return 1
    fi
    ok "Restore toàn diện xong. Bản trước-khôi-phục: $pre"
}

# --------------------------------------------------------------------------
# 12. Lệnh hằng ngày
# --------------------------------------------------------------------------
validate_service() {
    local s="$1" v
    for v in "${CORE_SERVICES[@]}" docs pgadmin; do [[ "$v" == "$s" ]] && return 0; done
    return 1
}

# up 1 dịch vụ, tôn trọng profile
svc_up() {
    case "$1" in
        docs) dc_docs up -d docs ;;
        pgadmin) dc_admin up -d pgadmin ;;
        migrate) dc run --rm migrate ;;
        *) dc up -d "$1" ;;
    esac
}

cmd_up() {
    require_docker
    ensure_external_volumes
    local svc="${1:-}"
    if [[ -z "$svc" ]]; then
        info ">> Up toàn bộ stack (profile docs/pgadmin không tự bật)..."
        UP_CONVERGE=1 up_or_die "toàn bộ stack" dc up -d
    else
        validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
        up_or_die "$svc" svc_up "$svc"
    fi
}

cmd_down() {
    require_docker
    sect "Dừng toàn bộ stack"
    info "Volumes mer-cms_* và thư mục uploads ($UPLOADS_DIR) KHÔNG bị đụng vào — lệnh này không có -v và script không bao giờ thêm -v."
    confirm_typed "down" "Toàn bộ container của MER sẽ dừng." || { info "Đã huỷ."; return 0; }
    dc down
    ok "Đã dừng. Bật lại: $0 up"
}

cmd_restart() {
    require_docker
    local svc="${1:-}"
    if [[ -z "$svc" ]]; then dc restart; else
        validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
        case "$svc" in
            docs) dc_docs restart docs; return 0 ;;
            pgadmin) dc_admin restart pgadmin; return 0 ;;
            *) dc restart "$svc" ;;
        esac
    fi
    # `docker compose restart` returns as soon as the container process
    # starts, but the API still has to hydrate its stores before it
    # listens — a health check chained right after restart saw 502 and
    # reported a healthy stack as broken (2026-12-11). Wait for the
    # healthchecks so restart only returns once services answer.
    wait_healthy 180 || true
}

cmd_stop() {
    require_docker
    local svc="${1:-}"
    [[ -n "$svc" ]] || die "stop: cần tên dịch vụ. Dừng toàn bộ thì dùng: $0 down"
    validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
    case "$svc" in
        docs) dc_docs stop docs ;;
        pgadmin) dc_admin stop pgadmin ;;
        *) dc stop "$svc" ;;
    esac
}

cmd_ps() { require_docker; dc ps "$@"; }

cmd_logs() {
    require_docker
    local svc="${1:-}"; [[ $# -gt 0 ]] && shift
    if [[ -z "$svc" ]]; then
        dc logs -f --tail=200 "$@"
    else
        validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
        case "$svc" in
            docs) dc_docs logs -f --tail=200 docs "$@" ;;
            pgadmin) dc_admin logs -f --tail=200 pgadmin "$@" ;;
            *) dc logs -f --tail=200 "$svc" "$@" ;;
        esac
    fi
}

cmd_shell() {
    require_docker
    local svc="${1:-}"
    [[ -n "$svc" ]] || die "shell: cần tên dịch vụ (vd: $0 shell api ; $0 shell db)"
    validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
    if [[ "$svc" == "db" ]]; then
        info ">> psql vào $PG_DB (gõ \\q để thoát)"
        dc exec db psql -U "$PG_USER" -d "$PG_DB"
    elif [[ "$svc" == "docs" ]]; then
        dc_docs exec docs sh
    elif [[ "$svc" == "pgadmin" ]]; then
        dc_admin exec pgadmin sh
    else
        dc exec "$svc" sh
    fi
}

cmd_rebuild() {
    require_docker
    local svc="${1:-}"
    [[ -n "$svc" ]] || die "rebuild: cần tên dịch vụ (vd: $0 rebuild frontend)"
    validate_service "$svc" || die "Dịch vụ không hợp lệ: $svc"
    apply_services "$svc"
    wait_healthy 180 || true
    ok "Đã rebuild: $svc"
}

cmd_rebuild_clean() {
    require_docker
    local target="${1:-all}" svcs
    case "$target" in
        all) svcs="$(printf '%s\n' "${BUILDABLE_SERVICES[@]}")" ;;
        app) svcs="$(printf '%s\n' api realtime worker web frontend)" ;;
        *) validate_service "$target" || die "rebuild-clean: đích không hợp lệ: $target (all | app | <dịch vụ>)"
           svcs="$target" ;;
    esac
    sect "REBUILD SẠCH (--no-cache): $(printf '%s' "$svcs" | paste -sd' ' -)"
    info "BẢO TOÀN 100%: mọi volume mer-cms_* (gồm mer-cms_mer-db, mer-cms_mer-letsencrypt)"
    info "và thư mục uploads ngoài repo ($UPLOADS_DIR) — lệnh này không xoá volume, không down -v."
    confirm_typed "rebuild-clean" "Build lại từ đầu sẽ tốn thời gian và container đích tạm dừng." || { info "Đã huỷ."; return 0; }
    local build_list=() s
    while IFS= read -r s; do [[ -n "$s" ]] && is_buildable "$s" && build_list+=("$s"); done <<< "$svcs"
    if (( ${#build_list[@]} > 0 )); then
        dc build --no-cache "${build_list[@]}" || die "Build --no-cache thất bại."
        local b
        for b in "${build_list[@]}"; do
            if [[ "$b" == "api" || "$b" == "worker" || "$b" == "web" ]]; then
                dc run --rm migrate || die "Migrate thất bại sau rebuild-clean."
                break
            fi
        done
        up_or_die "sau rebuild-clean: ${build_list[*]}" dc up -d "${build_list[@]}"
    fi
    # Các dịch vụ không có build (nginx...) trong đích: chỉ tạo lại
    local plain=()
    while IFS= read -r s; do [[ -n "$s" ]] && ! is_buildable "$s" && plain+=("$s"); done <<< "$svcs"
    if (( ${#plain[@]} > 0 )); then
        up_or_die "tạo lại ${plain[*]}" dc up -d --force-recreate "${plain[@]}"
    fi
    wait_healthy 240 || true
    ok "Rebuild-clean xong. Dữ liệu (volume + uploads) nguyên vẹn."
}


# --------------------------------------------------------------------------
# pilot-check — cổng sẵn sàng pilot 30 ngày / 1 chi nhánh (CHỈ ĐỌC:
# không deploy, không sửa .env, không in giá trị secret). Exit 1 khi
# còn mục chặn (⛔) để dùng được trong checklist/CI thủ công.
# --------------------------------------------------------------------------
cmd_pilot_check() {
    local blockers=0 warns=0
    sect "MER pilot-check — sẵn sàng pilot 30 ngày, 1 chi nhánh (chỉ đọc)"
    info "Máy: $(hostname 2>/dev/null || echo '?')  Thư mục: $PROJECT_DIR  Env: $MER_ENV"

    sect "Code / marker deploy"
    local branch head deployed
    branch="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
    head="$(git rev-parse HEAD 2>/dev/null || echo '')"
    deployed="$(deployed_revision)"
    info "  Nhánh: $branch @ ${head:0:8} (nhánh deploy: $DEPLOY_BRANCH)"
    if [[ "$branch" != "$DEPLOY_BRANCH" ]]; then
        warn "  ⛔ Không ở nhánh deploy $DEPLOY_BRANCH — update sẽ dừng."; blockers=$((blockers+1))
    fi
    if git_dirty_tracked; then
        warn "  ⛔ Cây thư mục có thay đổi tracked chưa commit — update sẽ dừng (script không stash/reset)."; blockers=$((blockers+1))
    else ok "  Cây thư mục sạch (tracked)."; fi
    if [[ -z "$deployed" ]]; then
        warn "  ⛔ Marker deploy thiếu/không hợp lệ — chưa chứng minh container chạy bản code này. Chạy update rồi pilot-check lại."; blockers=$((blockers+1))
    elif [[ "$deployed" == "$head" ]]; then
        ok "  Marker deploy khớp HEAD (${deployed:0:8})."
    else
        warn "  ⛔ Marker deploy ${deployed:0:8} != HEAD ${head:0:8} — container chưa chạy bản code trên đĩa."; blockers=$((blockers+1))
    fi

    sect ".env / secret (chỉ tên khoá, không giá trị, không tự xoay khoá)"
    env_sanity 0
    if (( ENV_PROBLEMS > 0 )); then
        warn "  ⛔ .env còn $ENV_PROBLEMS vấn đề bắt buộc (ở trên)."; blockers=$((blockers+1))
    fi
    local sk
    for sk in MER_MFA_SECRET_KEY MER_WEBHOOK_SECRET_KEY MER_PAYMENTS_SECRET_KEY; do
        if env_present "$sk"; then ok "  $sk: đã có mặt."
        else warn "  ⛔ $sk: thiếu/rỗng — chạy deploy VPS (./menu.sh vps auto) để tự sinh khi thiếu, hoặc sinh tay openssl rand -base64 32 đặt vào .env trên VPS, không gửi qua chat."; blockers=$((blockers+1)); fi
    done
    if env_present NEXT_PUBLIC_MER_ORG_ID; then ok "  NEXT_PUBLIC_MER_ORG_ID: đã có mặt (admin đúng tổ chức)."
    else warn "  ⛔ NEXT_PUBLIC_MER_ORG_ID trống — admin báo 'Chưa cấu hình tổ chức' (chạy bootstrap, điền org id, rebuild frontend)."; blockers=$((blockers+1)); fi

    sect "Backup / đường lui"
    local latest=""
    latest="$(ls -1dt "$(FULL_BACKUP_ROOT)"/mer-full-* "$PROJECT_DIR"/backups/full/mer-full-* 2>/dev/null | grep -v '\.incomplete$' | head -1 || true)"
    if [[ -z "$latest" ]]; then
        warn "  ⛔ Chưa có backup-full nào — chạy ./menu.sh backup rồi ./menu.sh verify trước pilot."; blockers=$((blockers+1))
    elif [[ ! -f "$latest/SHA256SUMS" ]]; then
        warn "  ⛔ Backup-full mới nhất thiếu SHA256SUMS (dở dang): $latest"; blockers=$((blockers+1))
    else
        ok "  Backup-full mới nhất: $latest (có SHA256SUMS; vẫn cần verify khôi phục thử định kỳ)."
    fi
    if [[ -n "${MER_BACKUP_OFFSITE_CMD:-$(env_get MER_BACKUP_OFFSITE_CMD)}" ]]; then
        ok "  Offsite: đã cấu hình MER_BACKUP_OFFSITE_CMD."
    else
        warn "  ⚠ Offsite chưa cấu hình — backup chỉ trên máy này, mất VPS = mất backup."; warns=$((warns+1))
    fi
    local avail_gb
    avail_gb=$(( $(df -Pk "$PROJECT_DIR" 2>/dev/null | awk 'NR==2 {print $4+0}') / 1024 / 1024 ))
    if (( avail_gb < MIN_FREE_GB )); then
        warn "  ⛔ Disk trống ${avail_gb}GB < ${MIN_FREE_GB}GB."; blockers=$((blockers+1))
    else ok "  Disk trống: ${avail_gb}GB."; fi

    sect "Checklist pilot thủ công (người vận hành xác nhận, script không tự kết luận)"
    info "  [ ] Health 2 lớp xanh: ./menu.sh vps health (apex/admin/api/docs)"
    info "  [ ] Demo 15 phút một luồng vàng với kế toán/quản lý chi nhánh pilot"
    info "  [ ] 1 chi nhánh thật: hàng/giá/tồn thật nhập qua catalog (không seed/demo public — seed fail-closed, publishStatus thiếu = draft)"
    info "  [ ] Đo hoàn vốn 30 ngày: KPI kho-tiền-công nợ trước/sau, chốt tiêu chí mở rộng"
    info "  [ ] Đường lui: backup-full + verify đạt, biết lệnh restore (không down -v)"
    info "  [ ] Kênh hỗ trợ pilot (Zalo) + SLA phản hồi đã thống nhất"

    sect "Kết luận pilot-check"
    if (( blockers > 0 )); then
        err "Chưa sẵn sàng pilot: $blockers mục chặn ⛔, $warns cảnh báo. Xử lý mục chặn rồi chạy lại: $0 pilot-check"
        return 1
    fi
    ok "Không còn mục chặn tự động ($warns cảnh báo). Hoàn tất checklist thủ công ở trên trước khi chào pilot."
    return 0
}

# --------------------------------------------------------------------------
# 13. help + menu tương tác
# --------------------------------------------------------------------------
cmd_help() {
    cat <<'EOF'
MER manage.sh — điều khiển toàn bộ Docker Compose (project mer-cms)

Dùng: bash manage.sh <lệnh> [đối số]     (không đối số + terminal -> mở menu)

TỔNG QUAN & TRIỂN KHAI
  status                  Bảng tổng quan: container/health, git, hạn SSL, disk, .env
  deploy                  Preflight -> kéo code an toàn -> build tất cả -> migrate -> up -> health 2 lớp
  update [dịch vụ]        Smart update: kéo code, chỉ build dịch vụ bị ảnh hưởng bởi file thay đổi
  pull                    Chỉ kéo code an toàn (fetch + ff-only), không build
  pilot-check             Cổng sẵn sàng pilot 30 ngày/1 chi nhánh (chỉ đọc; exit 1 nếu còn mục chặn)
  health                  Kiểm tra 2 lớp: MER nginx trực tiếp (18443) + public qua panel; chỉ rõ lớp hỏng

HẰNG NGÀY
  up [dịch vụ]            Up toàn bộ stack, hoặc 1 dịch vụ (docs/pgadmin tự dùng đúng profile)
  down                    Dừng toàn bộ (gõ xác nhận; KHÔNG xoá volume)
  restart [dịch vụ]       Restart toàn bộ hoặc 1 dịch vụ
  stop <dịch vụ>          Dừng 1 dịch vụ
  ps                      Trạng thái container
  logs [dịch vụ]          Logs (follow, --tail=200 mặc định; Ctrl+C thoát)
  shell <dịch vụ>         Shell trong container (db -> psql)
  rebuild <dịch vụ>       Build + tạo lại 1 dịch vụ (vd: rebuild frontend sau khi đổi NEXT_PUBLIC_*)
  rebuild-clean [all|app|<dịch vụ>]
                          Build --no-cache; BẢO TOÀN 100% volume mer-cms_* + uploads (gõ xác nhận)

SSL
  ssl-auto [--panel-install] SSL hai domain một lệnh: DNS 14 host -> probe gateway -> cấp cert HTTP-01 -> health
                          --panel-install: tự sửa gateway public thật (nginx hệ thống sites-enabled ưu tiên, aaPanel dự phòng; backup + nginx -t gate)
  ssl check               Kiểm tra cert mọi host (hạn dùng + SAN) + thông tin cert trong volume
  ssl renew               Gia hạn wildcard, reload MER nginx VÀ panel nginx
  ssl init [--staging|--force]
                          Cấp wildcard lần đầu qua DNS-01 (infra/scripts/init-ssl-wildcard.sh)

KHỞI TẠO & DỮ LIỆU
  bootstrap               Tạo tổ chức + owner đầu tiên từ BOOTSTRAP_*; in org id để điền NEXT_PUBLIC_MER_ORG_ID
  seed-demo               Đổ/làm mới dữ liệu demo vào tổ chức mer-demo (large, idempotent)
  backup                  pg_dump -> /www/wwwroot/mer-backups/mer-<thời gian>.sql.gz (giữ 7 bản)
  backup-full [nhãn]      Backup TOÀN DIỆN: DB + uploads + .env(600) + manifest commit + SHA256SUMS,
                          xoay vòng 7 ngày + 4 tuần, tự đẩy offsite nếu có MER_BACKUP_OFFSITE_CMD
  backups-full            Liệt kê backup toàn diện (+ bản DB-only)
  restore-full [thư mục]  Khôi phục DB+uploads (kiểm checksum, tự backup hiện tại trước, gõ xác nhận;
                          .env chỉ ghi đè khi xác nhận riêng). Không đối số = bản mới nhất
  backup-offsite [thư mục] Đẩy backup-full ra ngoài máy qua MER_BACKUP_OFFSITE_CMD (mặc định tắt)
  backup-verify [file|thư mục] Khôi phục thử vào DB tạm duy nhất mer_restore_test_* (alias: restore-drill)
  backup-schedule         Cron 02:30 backup-full hằng ngày + 03:15 Chủ nhật backup-verify
  backups                 Liệt kê các bản sao lưu DB-only
  restore <file.sql.gz>   Khôi phục DB (kiểm sha256, tự sao lưu hiện tại trước; gõ xác nhận)

Dịch vụ hợp lệ: db migrate api realtime web worker frontend nginx certbot docs pgadmin

AN TOÀN: script không bao giờ chạy git stash / reset --hard / down -v / xoá volume.
Kéo code chỉ ff-only; cây bẩn hoặc lịch sử phân kỳ -> dừng và báo rõ.
Biến môi trường: MER_ENV=local|vps, MER_DEPLOY_BRANCH, MER_BACKUP_DIR, MER_BACKUP_KEEP,
MER_BACKUP_FULL_KEEP_DAYS/WEEKS, MER_BACKUP_OFFSITE_CMD,
MER_MIN_FREE_GB, MER_DB_ACCESS=1 (thêm overlay compose.db-access.yaml).
EOF
}

pick_service() {
    local prompt="$1" ans
    printf '%s\n' "Dịch vụ: ${CORE_SERVICES[*]} docs pgadmin" >&2
    printf '%s' "$prompt" >&2
    read -r ans || ans=""
    printf '%s' "$ans"
}

cmd_menu() {
    require_docker
    local choice svc
    while true; do
        cat <<'EOF'

================= MER — MENU ĐIỀU KHIỂN (mer-cms) =================
  1) status            Bảng trạng thái tổng quan
  2) deploy            Deploy toàn diện
  3) update            Cập nhật thông minh (chỉ build phần thay đổi)
  4) health            Kiểm tra sức khoẻ 2 lớp
  5) up                Khởi động toàn bộ
  6) up 1 dịch vụ      Khởi động riêng 1 dịch vụ
  7) restart           Khởi động lại toàn bộ
  8) logs              Xem logs (chọn dịch vụ, Enter = tất cả)
  9) rebuild           Build lại 1 dịch vụ
 10) rebuild-clean     Rebuild sạch (bảo toàn dữ liệu, gõ xác nhận)
 11) down              Dừng toàn bộ (gõ xác nhận)
 12) ssl check         Kiểm tra chứng chỉ
 13) ssl renew         Gia hạn chứng chỉ + reload 2 lớp nginx
 14) bootstrap         Tạo tổ chức + owner đầu tiên
 15) backup            Sao lưu database
 16) backups           Danh sách bản sao lưu
  0) Thoát
=====================================================================
EOF
        printf 'Chọn: '
        read -r choice || break
        case "$choice" in
            1) cmd_status ;;
            2) cmd_deploy ;;
            3) cmd_update ;;
            4) cmd_health || true ;;
            5) cmd_up ;;
            6) svc="$(pick_service 'Dịch vụ cần up: ')"; [[ -n "$svc" ]] && cmd_up "$svc" ;;
            7) cmd_restart ;;
            8) svc="$(pick_service 'Dịch vụ cần xem logs (Enter = tất cả): ')"; if [[ -n "$svc" ]]; then cmd_logs "$svc"; else cmd_logs; fi ;;
            9) svc="$(pick_service 'Dịch vụ cần rebuild: ')"; [[ -n "$svc" ]] && cmd_rebuild "$svc" ;;
            10) cmd_rebuild_clean all ;;
            11) cmd_down ;;
            12) cmd_ssl check ;;
            13) cmd_ssl renew ;;
            14) cmd_bootstrap || true ;;
            15) cmd_backup ;;
            16) cmd_backups ;;
            0|"") break ;;
            *) warn "Lựa chọn không hợp lệ: $choice" ;;
        esac
    done
}

# --------------------------------------------------------------------------
# 14. Điều phối lệnh
# --------------------------------------------------------------------------
main() {
    if (( $# == 0 )); then
        if [[ -t 0 && -t 1 ]]; then cmd_menu; else cmd_help; fi
        return 0
    fi
    local cmd="$1"; shift
    case "$cmd" in
        status) cmd_status ;;
        deploy) cmd_deploy "$@" ;;
        update) cmd_update "$@" ;;
        pull|git-pull) require_docker; safe_pull ;;
        health) cmd_health ;;
        pilot-check) cmd_pilot_check ;;
        up) cmd_up "${1:-}" ;;
        down) cmd_down ;;
        restart) cmd_restart "${1:-}" ;;
        stop) cmd_stop "${1:-}" ;;
        ps) cmd_ps "$@" ;;
        logs) cmd_logs "$@" ;;
        shell) cmd_shell "${1:-}" ;;
        rebuild) cmd_rebuild "${1:-}" ;;
        rebuild-clean) cmd_rebuild_clean "${1:-all}" ;;
        ssl) cmd_ssl "$@" ;;
        ssl-auto) cmd_ssl_auto "$@" ;;
        check-ssl) cmd_ssl check ;;
        renew-ssl) cmd_ssl renew ;;
        bootstrap) cmd_bootstrap ;;
        seed-demo) cmd_seed_demo ;;
        backup) cmd_backup ;;
        backup-full) cmd_backup_full "${1:-}" ;;
        backups-full) cmd_backups_full ;;
        restore-full) cmd_restore_full "${1:-}" ;;
        backup-offsite) cmd_backup_offsite "${1:-}" ;;
        backup-prune) backup_full_prune ;;
        backups) cmd_backups ;;
        restore) cmd_restore "${1:-}" ;;
        backup-verify|restore-drill) cmd_backup_verify "${1:-}" ;;
        backup-schedule) cmd_backup_schedule ;;
        env-check) env_sanity 0; (( ENV_PROBLEMS == 0 )) || exit 1 ;;
        menu) cmd_menu ;;
        help|-h|--help) cmd_help ;;
        *) err "Lệnh không rõ: $cmd"; cmd_help; exit 2 ;;
    esac
}

main "$@"
