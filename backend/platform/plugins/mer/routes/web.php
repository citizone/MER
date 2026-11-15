<?php

use Botble\Base\Facades\AdminHelper;
use Illuminate\Support\Facades\Route;

AdminHelper::registerRoutes(function (): void {
    Route::group(['prefix' => 'mer', 'as' => 'mer.', 'permission' => 'mer.index'], function (): void {
        // 1. Dashboard, Core & CRM Data
        require __DIR__ . '/web/dashboard.php';

        // 2. Phân Tích & Biểu Đồ Chuyên Sâu
        require __DIR__ . '/web/analytics.php';

        // 3. Cảnh Báo & Việc Cần Xử Lý
        require __DIR__ . '/web/alerts.php';

        // 4. Báo Cáo Hàng Ngày & Vận Hành EOD
        require __DIR__ . '/web/daily-report.php';

        // 5. Orders & Giao Hàng
        require __DIR__ . '/web/orders.php';

        // 6. Chuẩn Hóa Định Danh (ID/UUID/Slug) & SEO Ads - Tracking Pixels
        require __DIR__ . '/web/seo-tracking.php';

        // ── KHỐI ROUTER QUẢN TRỊ & CÀI ĐẶT ─────────────────────────────────
        // 7. Cài đặt hệ thống, Phân quyền & Logs
        require __DIR__ . '/web/general.php';
        require __DIR__ . '/web/plugins.php';

        // 8. Quản lý RESTful API Engine
        require __DIR__ . '/web/apis.php';

        // 9. Quản lý Cron Jobs, Lập lịch & Scraper Cron Settings
        require __DIR__ . '/web/cron.php';

        // 10. MER Affiliate & Hoa hồng đối tác
        require __DIR__ . '/web/affiliate.php';

        // ── KHỐI CÔNG CỤ THU THẬP & NHẬP LIỆU DỮ LIỆU ─────────────────────
        // 11. Content Scraper (Thu thập dữ liệu tự động)
        require __DIR__ . '/web/scraper.php';

        // 12. Import & Đồng bộ Dữ liệu
        require __DIR__ . '/web/import.php';

        // 13. Đăng Nhanh Sản Phẩm Bằng AI & Dữ Liệu Thô (Fast Product SEO Importer)
        require __DIR__ . '/web/fast-import.php';

        // 14. MER E-Commerce Hub (Danh mục đa cấp, Thuộc tính biến thể, Khuyến mãi, Sản phẩm)
        require __DIR__ . '/web/ecommerce-hub.php';
    });
});

// ── KHỐI ROUTER CÔNG KHAI (DOCS DEVELOPER & REFERRAL LINK) ──────────────
require __DIR__ . '/web/public.php';
