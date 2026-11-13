<?php

use Botble\Mer\Http\Controllers\DocV2Controller;
use Botble\Mer\Http\Middleware\MerApiAuthMiddleware;
use Botble\Mer\Http\Middleware\MerApiLoggingMiddleware;
use Illuminate\Support\Facades\Route;

// ── Public Developer Documentation Portal ──
Route::get('docs/v2', [DocV2Controller::class, 'index'])->name('mer.docs.v2');

$apiHandler = function (): void {
    // 0. Public Endpoints (CORS Preflight, OpenAPI 3.0 & Docs)
    require __DIR__ . '/api/public.php';

    // API Engine Routes (Protected by Auth & Logging)
    Route::group([
        'middleware' => [
            MerApiAuthMiddleware::class,
            MerApiLoggingMiddleware::class,
        ],
    ], function (): void {
        // 1. Hệ thống & Quản trị chung (Discovery, Dashboard, Crons, Settings, Logs, Backups)
        require __DIR__ . '/api/system.php';

        // 1.1 Admin feature facade: mọi chức năng quản trị MER đều có REST endpoint riêng
        require __DIR__ . '/api/mer_admin.php';

        // 2. Tin Tức Anh Mập API (varient Database: Posts, Categories, Comments, Newsletters, Polls, Sync)
        require __DIR__ . '/api/tintuc.php';

        // 4. Xác thực Laravel Sanctum API (Login, Register, Me, Logout)
        require __DIR__ . '/api/auth.php';

        // 5. Thương mại điện tử & Scraper (Products, Categories, Orders, Invoices, Customers, Brands, Discounts, Scrapers)
        require __DIR__ . '/api/ecommerce.php';

        // 6. Marketplace Multi-vendor (Stores, Withdrawals, Revenues)
        require __DIR__ . '/api/marketplace.php';

        // 7. MER Affiliate & Đối tác hoa hồng
        require __DIR__ . '/api/affiliate.php';

        // Static extension routes must precede generic resources such as custom-fields/{id}.
        require __DIR__ . '/api/plugins.php';

        // 8. Mở rộng CMS, Nội dung & Thanh toán (Blog, Posts, Contacts, Payments, Media, Galleries, Testimonials)
        require __DIR__ . '/api/content.php';

        // 9. Chuẩn hóa SEO & Tracking Pixels (GA4, GTM, FB Pixel, FB CAPI, OpenGraph, Schema)
        require __DIR__ . '/api/seo_tracking.php';

        // 10. Địa giới hành chính (Countries, States, Cities, Location Tree)
        require __DIR__ . '/api/locations.php';

        // 11. Đa ngôn ngữ Frontend & Từ điển i18n
        require __DIR__ . '/api/translations.php';

    });
};

$apiDomains = array_filter(array_unique([
    env('API_SUBDOMAIN', 'api.mercms.shop'),
    'api.mercms.shop',
    'api.linhkienanhmap.shop',
    config('plugins.mer.general.api_subdomain'),
]));

// 1. Subdomain Routes
foreach ($apiDomains as $domain) {
    if (! empty($domain)) {
        Route::domain($domain)->group(function () use ($apiHandler): void {
            Route::prefix('api/v2')->as('api.v2.subdomain.')->group($apiHandler);
            Route::get('/', function () {
                return redirect('/api/v2');
            });
            Route::get('/docs/v2', [DocV2Controller::class, 'index']);
        });
    }
}

// 2. Main Domain Routes (https://{domain}/api/v2/...)
Route::prefix('api/v2')->as('api.v2.')->group($apiHandler);
