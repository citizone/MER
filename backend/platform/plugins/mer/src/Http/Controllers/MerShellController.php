<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\Assets;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerApiEndpoint;
use Botble\Mer\Models\MerApiKey;
use Botble\Mer\Models\MerApiLog;
use Botble\Mer\Models\ScrapeSource;
use Botble\Mer\Services\AffiliateCommissionService;
use Botble\Setting\Facades\Setting;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Render 1 shell blade duy nhất cho mọi trang admin của plugin MER.
 * Dữ liệu hiển thị được nạp bằng Vue 3 + TypeScript qua REST endpoints
 * (MerAdminDataController + các controller mutation hiện có).
 */
class MerShellController extends BaseController
{
    protected function shell(string $page, string $title, string $permission = 'mer.index', array $data = []): \Illuminate\Contracts\View\View
    {
        $cleanTitle = html_entity_decode(str_replace('&amp;', '&', $title), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        $this->pageTitle($cleanTitle);

        Assets::addScripts(['vue'])
            ->addStylesDirectly('vendor/core/plugins/mer/css/tabler-icons.min.css')
            ->addScriptsDirectly('vendor/core/plugins/mer/js/mer-app.js');

        $request = request();

        return (new MerPagePayload($request))
            ->setPage($page, $cleanTitle)
            ->requirePermission($permission)
            ->setData($data)
            ->render();
    }

    public function dashboard(Request $request): \Illuminate\Contracts\View\View
    {
        $stats = MerAdminDataController::getDashboardData();

        return $this->shell(
            'dashboard',
            trans('plugins/mer::mer.dashboard_title'),
            'mer.dashboard',
            [
                'stats' => $stats,
                'recentLogs' => $stats['recentLogs'] ?? [],
            ]
        );
    }

    public function orders(Request $request): \Illuminate\Contracts\View\View
    {
        $ordersData = MerAdminDataController::getOrdersData($request);

        return $this->shell(
            'orders',
            trans('plugins/mer::mer.orders_title'),
            'mer.index',
            [
                'ordersData' => $ordersData,
            ]
        );
    }

    public function shippingSettings(): \Illuminate\Contracts\View\View
    {
        $settingsData = MerAdminDataController::getShippingSettingsData();

        return $this->shell(
            'shipping-settings',
            trans('plugins/mer::mer.shipping_settings_title', [], 'vi') ?: 'Cài Đặt Đơn Hàng & Vận Chuyển',
            'mer.index',
            $settingsData
        );
    }

    public function plugins(Request $request): \Illuminate\Contracts\View\View
    {
        return $this->shell('plugins', 'Cấu hình Plugins', 'mer.index');
    }

    public function settings(): \Illuminate\Contracts\View\View
    {
        $defaultItems = (int) Setting::get('mer_default_items_per_page', 15);
        $maxQuery = (int) Setting::get('mer_max_query_limit', 200);

        $settings = [
            'api_enabled' => (bool) Setting::get('mer_api_enabled', true),
            'api_subdomain' => (string) Setting::get('mer_api_subdomain', config('plugins.mer.general.api_subdomain', 'api.linhkienanhmap.shop')),
            'api_rate_limit' => (int) Setting::get('mer_api_rate_limit', 60),
            'api_secret_key' => (string) Setting::get('mer_api_secret_key', config('plugins.mer.general.api_secret_key', '')),
            'log_enabled' => (bool) Setting::get('mer_log_enabled', true),
            'log_retention_days' => (int) Setting::get('mer_log_retention_days', 30),
            'cors_allowed_origins' => (string) Setting::get('mer_cors_allowed_origins', '*'),
            'cors_allowed_methods' => (string) Setting::get('mer_cors_allowed_methods', 'GET, POST, PUT, DELETE, OPTIONS'),
            'default_items_per_page' => $defaultItems,
            'max_query_limit' => $maxQuery,
            'api_default_limit' => (int) Setting::get('mer_api_default_limit', $defaultItems),
            'api_max_limit' => (int) Setting::get('mer_api_max_limit', $maxQuery),
            'affiliate_enabled' => (bool) Setting::get('mer_affiliate_enabled', true),
            'fast_import_enabled' => (bool) Setting::get('mer_fast_import_enabled', true),
            'scrape_content_enabled' => (bool) Setting::get('mer_cron_scrape_content_enabled', true),
            'scrape_shopcom_enabled' => (bool) Setting::get('mer_cron_scrape_shopcom_enabled', true),
            'scrape_wifipro_enabled' => (bool) Setting::get('mer_scrape_wifipro_enabled', true),
            'organize_categories_enabled' => (bool) Setting::get('mer_cron_organize_categories_enabled', true),
            'organize_products_enabled' => (bool) Setting::get('mer_cron_organize_products_enabled', true),
            'deduplicate_collections_enabled' => (bool) Setting::get('mer_cron_deduplicate_collections_enabled', true),
        ];

        return $this->shell('settings', trans('plugins/mer::mer.settings_title'), 'mer.settings', [
            'settings' => $settings,
        ]);
    }

    public function permissions(Request $request): \Illuminate\Contracts\View\View
    {
        $perPage = max(5, min((int) $request->input('per_page', 10), 200));
        $keys = MerApiKey::query()->orderByDesc('id')->paginate($perPage)->withQueryString();
        $keysList = MerPagePayload::paginateToArray($keys);

        return $this->shell('permissions', trans('plugins/mer::mer.permissions_title'), 'mer.permissions', [
            'keysList' => $keysList,
            'keys' => $keysList['data'] ?? [],
            'roles' => self::roles(),
            'perPage' => $perPage,
        ]);
    }

    public function endpoints(Request $request): \Illuminate\Contracts\View\View
    {
        MerApiEndpoint::ensureTableAndDefaults();

        $query = MerApiEndpoint::query();
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('path', 'LIKE', "%{$search}%")
                    ->orWhere('description', 'LIKE', "%{$search}%");
            });
        }
        if ($group = $request->input('group')) {
            $query->where('group', $group);
        }
        if ($method = $request->input('method')) {
            $query->where('method', strtoupper($method));
        }
        if ($request->filled('status')) {
            $query->where('is_active', (bool) $request->input('status'));
        }
        $perPage = max(5, min((int) $request->input('per_page', 15), 200));
        $endpoints = $query->orderBy('group')->orderBy('path')->paginate($perPage)->withQueryString();

        $logQuery = MerApiLog::query()->orderByDesc('id');
        $apiLogs = $logQuery->paginate(20, ['*'], 'logs_page')->withQueryString();

        return $this->shell('endpoints', trans('plugins/mer::mer.api_management_title'), 'mer.apis', [
            'endpointsList' => MerPagePayload::paginateToArray($endpoints),
            'groups' => MerApiEndpoint::query()->select('group')->distinct()->pluck('group')->all(),
            'activeEndpoints' => MerApiEndpoint::query()->where('is_active', true)->count(),
            'apiGlobalEnabled' => (bool) setting('mer_api_v2_enabled', 1),
            'apiKeysList' => MerPagePayload::paginateToArray(
                MerApiKey::query()->orderByDesc('id')->paginate(15, ['*'], 'keys_page')->withQueryString()
            ),
            'roles' => MerShellController::roles(),
            'apiLogsList' => MerPagePayload::paginateToArray($apiLogs),
            'logStats' => [
                'total' => MerApiLog::query()->count(),
                '2xx' => MerApiLog::query()->whereBetween('status_code', [200, 299])->count(),
                '4xx' => MerApiLog::query()->whereBetween('status_code', [400, 499])->count(),
                '5xx' => MerApiLog::query()->whereBetween('status_code', [500, 599])->count(),
                'avg_time' => round((float) (MerApiLog::query()->avg('response_time') ?? 0), 1),
            ],
            'activeTab' => $request->input('tab', 'endpoints'),
        ]);
    }

    public function cron(Request $request): \Illuminate\Contracts\View\View
    {
        return $this->shell('cron', trans('plugins/mer::mer.cron_title'), 'mer.cron', [
            'cron' => MerAdminDataController::getCronData(),
            'activeTab' => $request->input('tab', 'overview'),
        ]);
    }

    public function affiliate(Request $request): \Illuminate\Contracts\View\View
    {
        return $this->shell('affiliate', trans('plugins/mer::mer.affiliate_title'), 'mer.index', [
            'affiliate' => MerAdminDataController::getAffiliateData($request),
            'activeTab' => $request->input('tab', 'overview'),
        ]);
    }

    public function import(): \Illuminate\Contracts\View\View
    {
        return $this->shell('import', trans('plugins/mer::mer.import_title'), 'mer.import', [
            'stats' => MerAdminDataController::getImportStatsData(),
        ]);
    }

    public function fastImport(): \Illuminate\Contracts\View\View
    {
        return $this->shell('fast-import', trans('plugins/mer::mer.fast_import_title'), 'mer.index');
    }

    public function scraperIndex(Request $request): \Illuminate\Contracts\View\View
    {
        $perPage = max(5, min((int) $request->input('per_page', 20), 200));
        $sources = ScrapeSource::withCount(['logs as total_scraped' => fn ($q) => $q->where('status', 'success')])
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString();

        return $this->shell('scraper-index', trans('plugins/mer::mer.cron_sources_panel_title'), 'mer.index', [
            'sourcesList' => MerPagePayload::paginateToArray($sources),
        ]);
    }

    public function scraperCreate(): \Illuminate\Contracts\View\View
    {
        return $this->shell('scraper-form', trans('plugins/mer::mer.cron_source_add_title'), 'mer.index', [
            'isEdit' => false,
            'source' => null,
            'categories' => $this->blogCategories(),
        ]);
    }

    public function scraperEdit(int $id): \Illuminate\Contracts\View\View
    {
        $source = ScrapeSource::findOrFail($id);

        return $this->shell('scraper-form', trans('plugins/mer::mer.scraper_edit_title', ['name' => $source->name]), 'mer.index', [
            'isEdit' => true,
            'source' => $source->toArray(),
            'sourceId' => $source->id,
            'categories' => $this->blogCategories(),
        ]);
    }

    public function scraperLogs(int $id, Request $request): \Illuminate\Contracts\View\View
    {
        $source = ScrapeSource::findOrFail($id);
        $perPage = max(5, min((int) $request->input('per_page', 30), 200));
        $logs = $source->logs()->orderByDesc('scraped_at')->paginate($perPage)->withQueryString();

        return $this->shell('scraper-logs', trans('plugins/mer::mer.scraper_logs_title', ['name' => $source->name]), 'mer.index', [
            'source' => $source->toArray(),
            'sourceId' => $source->id,
            'stats' => [
                'success' => $source->logs()->where('status', 'success')->count(),
                'failed' => $source->logs()->where('status', 'failed')->count(),
                'lastRun' => $source->last_scraped_at?->toIso8601String(),
            ],
            'logsList' => MerPagePayload::paginateToArray($logs),
        ]);
    }

    public function wifipro(): \Illuminate\Contracts\View\View
    {
        return $this->shell('wifipro', trans('plugins/mer::mer.scrape_wifipro_title'), 'mer.cron', [
            'wifipro' => MerAdminDataController::getWifiproData(),
        ]);
    }

    protected function blogCategories(): array
    {
        return \Botble\Blog\Models\Category::where('status', 'published')->orderBy('name')->get(['id', 'name'])->toArray();
    }

    public static function roles(): array
    {
        return [
            [
                'name' => trans('plugins/mer::mer.role_admin_name'),
                'slug' => 'admin',
                'description' => trans('plugins/mer::mer.role_admin_desc'),
                'scopes' => ['dashboard:read', 'settings:manage', 'permissions:manage', 'logs:manage', 'ecommerce:*'],
            ],
            [
                'name' => trans('plugins/mer::mer.role_manager_name'),
                'slug' => 'manager',
                'description' => trans('plugins/mer::mer.role_manager_desc'),
                'scopes' => ['dashboard:read', 'settings:read', 'logs:read', 'ecommerce:read', 'ecommerce:write'],
            ],
            [
                'name' => trans('plugins/mer::mer.role_viewer_name'),
                'slug' => 'viewer',
                'description' => trans('plugins/mer::mer.role_viewer_desc'),
                'scopes' => ['dashboard:read', 'logs:read', 'ecommerce:read'],
            ],
        ];
    }

    public function featurePlaceholder(string $slug): \Illuminate\Contracts\View\View
    {
        if ($slug === 'daily-report') {
            return $this->dailyReport(request());
        }

        if ($slug === 'analytics') {
            return $this->analytics(request());
        }

        if ($slug === 'alerts') {
            return $this->alerts(request());
        }

        $feature = self::getFeatureConfig($slug);

        if (! empty($feature['title'])) {
            $feature['title'] = html_entity_decode(str_replace('&amp;', '&', __($feature['title'])), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }
        if (! empty($feature['desc'])) {
            $feature['desc'] = html_entity_decode(str_replace('&amp;', '&', __($feature['desc'])), ENT_QUOTES | ENT_HTML5, 'UTF-8');
        }
        if (! empty($feature['features']) && is_array($feature['features'])) {
            $feature['features'] = array_map(fn ($f) => __($f), $feature['features']);
        }

        return $this->shell(
            'coming-soon',
            $feature['title'] ?? trans('plugins/mer::mer.feature_under_development'),
            'mer.index',
            [
                'feature' => $feature,
            ]
        );
    }

    public static function getFeatureConfig(string $slug): array
    {
        $path = plugin_path('mer/resources/data/features.json');
        if (! file_exists($path)) {
            $path = plugin_path('mer/resources/lang/vi/features.json');
        }
        $features = [];
        
        if (file_exists($path)) {
            $features = json_decode(file_get_contents($path), true) ?? [];
        }

        return $features[$slug] ?? ($features['default_feature'] ?? []);
    }

    public function categories(Request $request): \Illuminate\Contracts\View\View
    {
        $controller = new MerEcommerceHubController();
        $data = $controller->categoriesData()->getData(true)['data'] ?? [];

        return $this->shell(
            'categories',
            'Quản Lý Danh Mục Sản Phẩm Đa Cấp',
            'mer.index',
            $data
        );
    }

    public function attributes(Request $request): \Illuminate\Contracts\View\View
    {
        $controller = new MerEcommerceHubController();
        $data = $controller->attributesData()->getData(true)['data'] ?? [];

        return $this->shell(
            'attributes',
            'Thuộc Tính & Biến Thể Sản Phẩm',
            'mer.index',
            $data
        );
    }

    public function promotions(Request $request): \Illuminate\Contracts\View\View
    {
        $controller = new MerEcommerceHubController();
        $data = $controller->promotionsData()->getData(true)['data'] ?? [];

        return $this->shell(
            'promotions',
            'Quản Lý Khuyến Mãi & Flash Sale',
            'mer.index',
            $data
        );
    }

    public function products(Request $request): \Illuminate\Contracts\View\View
    {
        $controller = new MerEcommerceHubController();
        $data = $controller->productsData($request)->getData(true)['data'] ?? [];

        return $this->shell(
            'products',
            'Quản Lý Sản Phẩm MER Hub',
            'mer.index',
            $data
        );
    }

    public function dailyReport(Request $request): \Illuminate\Contracts\View\View
    {
        $controller = new MerDailyReportController();
        $data = $controller->data($request)->getData(true)['data'] ?? [];

        return $this->shell(
            'daily-report',
            'Báo Cáo Chi Tiết Hàng Ngày & Vận Hành EOD',
            'mer.index',
            $data
        );
    }

    public function analytics(Request $request): \Illuminate\Contracts\View\View
    {
        $data = MerAdminDataController::getAnalyticsData($request);

        return $this->shell(
            'analytics',
            'Báo Cáo & Thống Kê Doanh Thu MER',
            'mer.analytics.index',
            [
                'analytics' => $data,
            ]
        );
    }

    public function alerts(Request $request): \Illuminate\Contracts\View\View
    {
        $data = MerAdminDataController::getAlertsData($request);

        return $this->shell(
            'alerts',
            'Trung Tâm Cảnh Báo & Việc Cần Xử Lý',
            'mer.dashboard',
            [
                'alerts' => $data,
            ]
        );
    }

    public function seoTracking(Request $request): \Illuminate\Contracts\View\View
    {
        $stats = \Botble\Mer\Services\MerSeoService::getSummaryStats();
        $tracking = \Botble\Mer\Services\MerTrackingService::getSettings();

        return $this->shell(
            'seo-tracking',
            'Chuẩn Hóa Định Danh (ID, UUID, Slug) & SEO Ads - Tracking Pixels',
            'mer.index',
            [
                'stats' => $stats,
                'tracking' => $tracking,
            ]
        );
    }

    public function warehouses(Request $request): \Illuminate\Contracts\View\View
    {
        $stats = \Botble\Mer\Services\MerWarehouseService::getSummaryStats();
        $warehouses = \Botble\Mer\Services\MerWarehouseService::getWarehousesList();

        return $this->shell(
            'warehouses',
            'Quản Lý Hệ Thống Đa Kho (Multi-Warehouse) MER',
            'mer.warehouses.index',
            [
                'stats' => $stats,
                'warehouses' => $warehouses,
            ]
        );
    }

    public function tags(Request $request): \Illuminate\Contracts\View\View
    {
        $stats = \Botble\Mer\Services\MerTagService::getSummaryStats();
        $tagsData = \Botble\Mer\Services\MerTagService::getTagsList(null, 20, 1);

        return $this->shell(
            'tags',
            'Quản Lý & Đồng Bộ Từ Khóa (Product Tags) MER',
            'mer.tags.index',
            [
                'stats' => $stats,
                'tags' => $tagsData,
            ]
        );
    }
}


