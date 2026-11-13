-- ==============================================================================
-- KHỞI TẠO CƠ SỞ DỮ LIỆU CHO MER CMS
-- mer_db : Laravel Botble CMS (Admin Panel & Headless RESTful API)
-- ==============================================================================

CREATE DATABASE IF NOT EXISTS `mer_db` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- Cấp toàn quyền cho mer_user quản trị database trên Docker
GRANT ALL PRIVILEGES ON *.* TO 'mer_user'@'%' WITH GRANT OPTION;
FLUSH PRIVILEGES;

