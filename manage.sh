#!/usr/bin/env bash
# ==============================================================================
# Trình điều khiển nhanh MER (Docker Compose 100%) - Tự động định vị Root Dir
# Hệ thống: Storefront Web + REST API + Admin Frontend (Velzon) + Worker + PostgreSQL
# Chạy ở bất kỳ đâu trên hệ thống: không cần "cd /www/wwwroot/MER"
#
# Dùng:
#   bash manage.sh                     -> Mở Menu điều khiển phân nhóm trực quan
#   bash manage.sh status              -> Bảng trạng thái tổng quan (container, git, SSL, disk, .env)
#   bash manage.sh deploy              -> Deploy toàn diện All-in-One (kiểm tra -> kéo code an toàn -> build -> health check 2 lớp)
#   bash manage.sh update              -> Smart Update (kéo Git & chỉ build lại dịch vụ có code thay đổi)
#   bash manage.sh update api          -> Cập nhật riêng 1 dịch vụ (vd: api, frontend, nginx)
#   bash manage.sh health              -> Kiểm tra sức khoẻ 2 lớp: MER nginx trực tiếp (18443) + public qua panel
#
# -- ĐIỀU KHIỂN TỔNG HỢP --
#   bash manage.sh up [dịch vụ]        -> Khởi động toàn bộ (hoặc 1 dịch vụ)
#   bash manage.sh down                -> Dừng toàn bộ (gõ xác nhận; KHÔNG bao giờ xoá volume)
#   bash manage.sh restart [dịch vụ]   -> Khởi động lại
#   bash manage.sh stop [dịch vụ]      -> Dừng 1 dịch vụ
#   bash manage.sh ps                  -> Trạng thái container
#   bash manage.sh logs [dịch vụ]      -> Xem logs (mặc định follow, Ctrl+C để thoát)
#   bash manage.sh shell <dịch vụ>     -> Mở shell trong container (db -> psql)
#   bash manage.sh rebuild <dịch vụ>   -> Build lại + tạo lại 1 dịch vụ
#   bash manage.sh rebuild-clean [all|app|<dịch vụ>]
#                                      -> Rebuild sạch --no-cache, BẢO TOÀN 100% volume mer-cms_* + thư mục uploads
#
# -- SSL / KHỞI TẠO / DỮ LIỆU --
#   bash manage.sh ssl check           -> Kiểm tra chứng chỉ mọi host (hạn dùng, SAN)
#   bash manage.sh ssl renew           -> Gia hạn wildcard + nạp lại CẢ 2 lớp nginx (MER + panel aaPanel)
#   bash manage.sh ssl init [--staging|--force] -> Cấp chứng chỉ wildcard lần đầu (DNS-01)
#   bash manage.sh bootstrap           -> Tạo tổ chức + tài khoản owner đầu tiên từ BOOTSTRAP_* trong .env
#   bash menu.sh                      -> Cửa vào Local/VPS (hỏi môi trường, link check, auto VPS)
#   bash manage.sh backup-full        -> Backup toàn diện DB+uploads+.env+manifest (xoay 7 ngày/4 tuần)
#   bash manage.sh restore-full       -> Khôi phục toàn diện từ backup-full mới nhất (có xác nhận)
#   bash manage.sh backup             -> Sao lưu PostgreSQL ra /www/wwwroot/mer-backups (giữ 7 bản gần nhất)
#   bash manage.sh backups             -> Liệt kê các bản sao lưu
#   bash manage.sh restore <file>      -> Khôi phục DB từ bản sao lưu (tự sao lưu hiện tại trước, gõ xác nhận)
#
# AN TOÀN (bài học mất dữ liệu của dự án chị em): script này KHÔNG BAO GIỜ
# chạy git stash, git reset --hard, docker compose down -v hay xoá volume.
# Kéo code chỉ bằng fetch + merge --ff-only; cây thư mục bẩn -> dừng ngay.
# Chi tiết đầy đủ: bash manage.sh help
# ==============================================================================

set -e

# 1. Tự động tìm đường dẫn gốc thật của dự án (hỗ trợ gọi từ thư mục bất kỳ, symlink, alias)
resolve_target_dir() {
    local source="${BASH_SOURCE[0]}"
    while [ -h "$source" ]; do
        local dir="$(cd -P "$(dirname "$source")" >/dev/null 2>&1 && pwd)"
        source="$(readlink "$source")"
        [[ $source != /* ]] && source="$dir/$source"
    done
    local script_dir="$(cd -P "$(dirname "$source")" >/dev/null 2>&1 && pwd)"

    if [ -f "$script_dir/scripts/manage.sh" ]; then
        echo "$script_dir"
        return 0
    fi

    # Fallback kiểm tra các thư mục chuẩn trên server
    for candidate in "/www/wwwroot/MER" "/var/www/MER" "$PWD"; do
        if [ -n "$candidate" ] && [ -f "$candidate/scripts/manage.sh" ]; then
            echo "$candidate"
            return 0
        fi
    done

    echo "$script_dir"
}

PROJECT_DIR="$(resolve_target_dir)"

# 2. Luôn chuyển về thư mục gốc dự án trước khi thực thi bất kỳ thao tác nào
cd "$PROJECT_DIR" || exit 1
export MER_PROJECT_DIR="$PROJECT_DIR"

# 3. Tự động hỗ trợ lệnh toàn cục 'mer-manage' trong /usr/local/bin nếu chạy dưới quyền root.
#    LƯU Ý: VPS này dùng chung với dự án WECONS vốn đã chiếm tên 'manage' —
#    MER dùng tên riêng 'mer-manage' để không bao giờ ghi đè của nhau.
if [ "$(id -u 2>/dev/null)" = "0" ] && [ -d "/usr/local/bin" ] && [ ! -L "/usr/local/bin/mer-manage" ] && [ ! -f "/usr/local/bin/mer-manage" ]; then
    ln -sf "$PROJECT_DIR/manage.sh" /usr/local/bin/mer-manage 2>/dev/null || true
fi

# 4. Thực thi scripts/manage.sh trong đúng bối cảnh thư mục dự án
exec bash "$PROJECT_DIR/scripts/manage.sh" "$@"
