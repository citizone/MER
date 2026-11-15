<?php

namespace Botble\Mer\Providers;

use Botble\Base\Facades\DashboardMenu;
use Botble\Base\Facades\PanelSectionManager;
use Botble\Base\PanelSections\PanelSectionItem;
use Botble\Base\PanelSections\SettingOthersPanelSection;
use Botble\Base\Supports\DashboardMenuItem;
use Botble\Base\Supports\ServiceProvider;
use Botble\Base\Traits\LoadAndPublishDataTrait;
use Botble\Mer\Console\Commands\FixProductPricesCommand;
use Botble\Mer\Console\Commands\ImportProductCategoriesCommand;
use Botble\Mer\Console\Commands\OptimizePerformanceCommand;
use Botble\Mer\Console\Commands\OrganizeProductCategoriesCommand;
use Botble\Mer\Console\Commands\OrganizeProductsCommand;
use Botble\Mer\Console\Commands\PurgeBrokenPostsCommand;
use Botble\Mer\Console\Commands\ScrapeContentCommand;
use Botble\Mer\Console\Commands\ScrapeShopcomCommand;
use Botble\Mer\Console\Commands\ScrapeWifiproCommand;
use Botble\Mer\Console\Commands\BackupDatabaseCommand;
use Botble\Mer\Console\Commands\SyncDataModulesCommand;
use Botble\Mer\Console\Commands\ComprehensiveOrganizeCommand;
use Botble\Mer\Console\Commands\DeduplicateProductCollectionsCommand;
use Botble\Mer\Console\Commands\SyncExistingShopcomProductsCommand;
use Botble\Mer\Console\Commands\UpdateAllInventoryCommand;
use Botble\Mer\Services\AffiliateCommissionService;
use Botble\Mer\Services\ApiScannerService;
use Botble\Mer\Services\ApiTesterService;
use Botble\Mer\Services\BackgroundProcessService;
use Botble\Mer\Services\ContentScraperService;
use Botble\Mer\Console\Commands\SettleAffiliateCommissionsCommand;
use Botble\Mer\Services\CronManagerService;
use Botble\Mer\Services\DefaultEndpointsService;
use Botble\Mer\Services\HtmlFetcherService;
use Botble\Mer\Services\OpenApiGeneratorService;
use Illuminate\Console\Scheduling\Schedule;

class MerServiceProvider extends ServiceProvider
{
    use LoadAndPublishDataTrait;

    public function register(): void
    {
        $this->commands([
            ScrapeContentCommand::class,
            ScrapeShopcomCommand::class,
            ScrapeWifiproCommand::class,
            FixProductPricesCommand::class,
            PurgeBrokenPostsCommand::class,
            OptimizePerformanceCommand::class,
            ImportProductCategoriesCommand::class,
            OrganizeProductCategoriesCommand::class,
            OrganizeProductsCommand::class,
            UpdateAllInventoryCommand::class,
            SyncExistingShopcomProductsCommand::class,
            DeduplicateProductCollectionsCommand::class,
            ComprehensiveOrganizeCommand::class,
            SettleAffiliateCommissionsCommand::class,
            BackupDatabaseCommand::class,
            SyncDataModulesCommand::class,
            \Botble\Mer\Console\Commands\StandardizeIdentitiesAndSeoCommand::class,
        ]);

        // Bind services as singletons for DI
        $this->app->singleton(BackgroundProcessService::class);
        $this->app->singleton(HtmlFetcherService::class);
        $this->app->singleton(AffiliateCommissionService::class);
        $this->app->singleton(DefaultEndpointsService::class);
        $this->app->singleton(OpenApiGeneratorService::class);
        $this->app->singleton(ApiScannerService::class);
        $this->app->singleton(ApiTesterService::class);
        $this->app->singleton(CronManagerService::class);
        $this->app->singleton(ContentScraperService::class, fn($app) => new ContentScraperService(
            $app->make(HtmlFetcherService::class)
        ));
    }

    public function boot(): void
    {
        \Illuminate\Support\Facades\RateLimiter::for('mer-auth', fn (\Illuminate\Http\Request $request) =>
            \Illuminate\Cache\RateLimiting\Limit::perMinute(20)->by($request->ip())
        );
        $this
            ->setNamespace('plugins/mer')
            ->loadHelpers()
            ->loadAndPublishConfigurations(['general', 'permissions'])
            ->loadRoutes(['web', 'api'])
            ->loadAndPublishViews()
            ->loadAndPublishTranslations()
            ->publishAssets()
            ->loadMigrations();

        $this->loadJsonTranslationsFrom($this->getTranslationsPath());
        $this->callAfterResolving('translator', function (\Illuminate\Translation\Translator $translator): void {
            (new \Botble\Mer\Services\TranslationDictionary(__DIR__ . '/../../resources/lang'))->registerWith($translator);
        });

        // Đăng ký CaptureReferralMiddleware vào group web để bắt ?ref=...
        $this->app['router']->pushMiddlewareToGroup('web', \Botble\Mer\Http\Middleware\CaptureReferralMiddleware::class);

        // Tự động inject Google Analytics 4 (Property ID: 548062295, Tag: G-SS0HEQPR5S) vào tất cả giao diện Backend Admin và Frontend Theme
        add_filter(BASE_FILTER_HEAD_LAYOUT_TEMPLATE, function (?string $html): string {
            $gaScript = <<<'HTML'
<!-- Google Analytics (GA4 / GTM) Property ID: 548062295 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S"></script>
<script async src="https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-SS0HEQPR5S', {
    send_page_view: true,
    cookie_domain: 'auto'
  });
</script>
HTML;
            return ($html ?? '') . "\n" . $gaScript;
        }, 120);

        if (defined('THEME_FRONT_HEADER')) {
            add_filter(THEME_FRONT_HEADER, function (?string $html): string {
                if ($html && str_contains($html, 'G-SS0HEQPR5S')) {
                    return $html;
                }
                $gaScript = <<<'HTML'
<!-- Google Analytics (GA4 / GTM) Property ID: 548062295 -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S"></script>
<script async src="https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-SS0HEQPR5S', {
    send_page_view: true,
    cookie_domain: 'auto'
  });
</script>
HTML;
                return ($html ?? '') . "\n" . $gaScript;
            }, 120);
        }

        // Đăng ký lắng nghe sự kiện đơn hàng Ecommerce để tính hoa hồng tự động
        $events = $this->app['events'];
        if (class_exists(\Botble\Ecommerce\Events\OrderCreated::class)) {
            $events->listen(\Botble\Ecommerce\Events\OrderCreated::class, [\Botble\Mer\Listeners\OrderEventListener::class, 'handleOrderCreated']);
        }
        if (class_exists(\Botble\Ecommerce\Events\OrderCompletedEvent::class)) {
            $events->listen(\Botble\Ecommerce\Events\OrderCompletedEvent::class, [\Botble\Mer\Listeners\OrderEventListener::class, 'handleOrderCompleted']);
        }
        if (class_exists(\Botble\Ecommerce\Events\OrderCancelledEvent::class)) {
            $events->listen(\Botble\Ecommerce\Events\OrderCancelledEvent::class, [\Botble\Mer\Listeners\OrderEventListener::class, 'handleOrderCancelled']);
        }

        // Chuẩn hóa định danh (Task 3.1): Tự động tạo UUID cho Product, Post, Order
        if (class_exists(\Botble\Ecommerce\Models\Product::class)) {
            \Botble\Ecommerce\Models\Product::creating(function ($product) {
                if (empty($product->uuid)) {
                    $product->uuid = (string) \Illuminate\Support\Str::uuid();
                }
            });
            \Botble\Ecommerce\Models\Product::saved(function ($product) {
                if (class_exists(\Botble\Slug\Models\Slug::class)) {
                    $slugExists = \Botble\Slug\Models\Slug::query()
                        ->where('reference_type', \Botble\Ecommerce\Models\Product::class)
                        ->where('reference_id', $product->id)
                        ->exists();
                    if (! $slugExists) {
                        $baseKey = ! empty($product->slug) ? $product->slug : \Illuminate\Support\Str::slug($product->name);
                        $key = $baseKey ?: 'product-' . $product->id;
                        $count = 1;
                        while (\Botble\Slug\Models\Slug::query()->where('key', $key)->exists()) {
                            $key = $baseKey . '-' . ($count++);
                        }
                        \Botble\Slug\Models\Slug::query()->create([
                            'key' => $key,
                            'reference_type' => \Botble\Ecommerce\Models\Product::class,
                            'reference_id' => $product->id,
                            'prefix' => 'products',
                        ]);
                    }
                }
            });
        }

        if (class_exists(\Botble\Blog\Models\Post::class)) {
            \Botble\Blog\Models\Post::creating(function ($post) {
                if (empty($post->uuid)) {
                    $post->uuid = (string) \Illuminate\Support\Str::uuid();
                }
            });
            \Botble\Blog\Models\Post::saved(function ($post) {
                if (class_exists(\Botble\Slug\Models\Slug::class)) {
                    $slugExists = \Botble\Slug\Models\Slug::query()
                        ->where('reference_type', \Botble\Blog\Models\Post::class)
                        ->where('reference_id', $post->id)
                        ->exists();
                    if (! $slugExists) {
                        $baseKey = \Illuminate\Support\Str::slug($post->name);
                        $key = $baseKey ?: 'post-' . $post->id;
                        $count = 1;
                        while (\Botble\Slug\Models\Slug::query()->where('key', $key)->exists()) {
                            $key = $baseKey . '-' . ($count++);
                        }
                        \Botble\Slug\Models\Slug::query()->create([
                            'key' => $key,
                            'reference_type' => \Botble\Blog\Models\Post::class,
                            'reference_id' => $post->id,
                            'prefix' => 'posts',
                        ]);
                    }
                }
            });
        }

        if (class_exists(\Botble\Ecommerce\Models\Order::class)) {
            \Botble\Ecommerce\Models\Order::creating(function ($order) {
                if (empty($order->uuid)) {
                    $order->uuid = (string) \Illuminate\Support\Str::uuid();
                }
            });
        }

        // Tự động chèn mã đo lường (GA4, GTM, FB Pixel) vào <head> và <body> của website (Task 3.4)
        if (defined('THEME_FRONT_HEADER')) {
            add_filter(THEME_FRONT_HEADER, function (?string $html): string {
                return ($html ?? '') . "\n" . \Botble\Mer\Services\MerTrackingService::renderHeadScripts();
            }, 100);
        }

        if (defined('THEME_FRONT_BODY')) {
            add_filter(THEME_FRONT_BODY, function (?string $html): string {
                return ($html ?? '') . "\n" . \Botble\Mer\Services\MerTrackingService::renderBodyScripts();
            }, 100);
        }

        // Tự động bắn Facebook CAPI Purchase khi đơn hàng hoàn thành
        if (class_exists(\Botble\Ecommerce\Events\OrderCompletedEvent::class)) {
            $events->listen(\Botble\Ecommerce\Events\OrderCompletedEvent::class, function ($event) {
                try {
                    $order = $event->order;
                    if ($order) {
                        \Botble\Mer\Services\MerTrackingService::sendFacebookCapiEvent('Purchase', [
                            'value' => (float) $order->amount,
                            'currency' => 'VND',
                            'order_id' => (string) ($order->uuid ?? $order->code ?? $order->id),
                        ], [
                            'email' => $order->user->email ?? $order->address->email ?? null,
                            'phone' => $order->user->phone ?? $order->address->phone ?? null,
                            'external_id' => $order->user_id ?? null,
                        ]);
                    }
                } catch (\Throwable $e) {
                    \Illuminate\Support\Facades\Log::warning('FB CAPI OrderCompleted error: ' . $e->getMessage());
                }
            });
        }

        add_filter(BASE_FILTER_TOP_HEADER_LAYOUT, function (?string $options): ?string {
            $style = '<style>
                /* MER Admin Sidebar: Đảm bảo sidebar dài full 100vh, sticky cố định khi cuộn trang, không bị khoảng trắng */
                @media (min-width: 992px) {
                    #sidebar-menu-main.navbar-vertical,
                    #sidebar-menu-main,
                    .navbar-vertical.navbar-expand-lg {
                        position: sticky !important;
                        top: 0 !important;
                        height: 100vh !important;
                        max-height: 100vh !important;
                        min-height: 100vh !important;
                        overflow-y: auto !important;
                        overflow-x: hidden !important;
                        flex-shrink: 0 !important;
                        align-self: flex-start !important;
                        background-color: #1f2937 !important;
                        z-index: 1000 !important;
                    }

                    .d-block.d-lg-flex {
                        min-height: 100vh !important;
                    }

                    #sidebar-menu-main > [class*="container"] {
                        display: flex !important;
                        flex-direction: column !important;
                        min-height: 100% !important;
                        height: 100% !important;
                        padding-bottom: 2.5rem !important;
                    }

                    #sidebar-menu {
                        display: flex !important;
                        flex-direction: column !important;
                        flex: 1 1 auto !important;
                    }
                }

                #sidebar-menu-main {
                    scrollbar-width: thin !important;
                    scrollbar-color: rgba(255, 255, 255, 0.25) transparent !important;
                }
                #sidebar-menu-main::-webkit-scrollbar {
                    width: 5px !important;
                }
                #sidebar-menu-main::-webkit-scrollbar-thumb {
                    background: rgba(255, 255, 255, 0.25) !important;
                    border-radius: 4px !important;
                }
                #sidebar-menu-main::-webkit-scrollbar-thumb:hover {
                    background: rgba(255, 255, 255, 0.5) !important;
                }

                /* Căn lề và phong cách Menu MER */
                #sidebar-menu .nav-item > a.nav-link {
                    font-size: 0.86rem !important;
                    font-weight: 500 !important;
                    padding: 0.52rem 0.85rem !important;
                    border-radius: 6px !important;
                    margin: 1px 8px !important;
                    transition: all 0.2s ease !important;
                }
                #sidebar-menu .nav-item > a.nav-link:hover {
                    background: rgba(255, 255, 255, 0.08) !important;
                    color: #ffffff !important;
                }
                #sidebar-menu .nav-item > a.nav-link.active,
                #sidebar-menu .nav-item.active > a.nav-link {
                    background: rgba(32, 107, 196, 0.45) !important;
                    color: #ffffff !important;
                    font-weight: 600 !important;
                }

                /* Dropdown Cấp 2 của Plugin MER */
                #sidebar-menu .nav-item#cms-plugins-mer > .dropdown-menu {
                    background: rgba(0, 0, 0, 0.18) !important;
                    border-radius: 0 0 6px 6px !important;
                    margin: 0 8px 4px 8px !important;
                    padding: 4px 0 !important;
                }

                /* Các nhóm phân hệ Cấp 2 */
                #sidebar-menu .nav-item#cms-plugins-mer > .dropdown-menu > .dropdown > a.dropdown-toggle,
                #sidebar-menu .nav-item#cms-plugins-mer > .dropdown-menu > a.dropdown-item {
                    font-size: 0.835rem !important;
                    font-weight: 600 !important;
                    padding: 0.46rem 1rem 0.46rem 1.6rem !important;
                    color: rgba(255, 255, 255, 0.85) !important;
                    display: flex !important;
                    align-items: center !important;
                    transition: all 0.15s ease !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer > .dropdown-menu > .dropdown > a.dropdown-toggle:hover,
                #sidebar-menu .nav-item#cms-plugins-mer > .dropdown-menu > a.dropdown-item:hover {
                    color: #ffffff !important;
                    background: rgba(255, 255, 255, 0.08) !important;
                }

                /* Dropdown Cấp 3 (Menu con phụ thuộc vào menu cha như Orders, Products...) */
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu {
                    background: rgba(0, 0, 0, 0.28) !important;
                    border-left: 2px solid rgba(32, 107, 196, 0.6) !important;
                    margin: 2px 8px 4px 1.5rem !important;
                    padding: 3px 0 !important;
                    border-radius: 4px !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item {
                    font-size: 0.80rem !important;
                    font-weight: 400 !important;
                    padding: 0.38rem 1rem 0.38rem 1.25rem !important;
                    color: rgba(255, 255, 255, 0.72) !important;
                    display: flex !important;
                    align-items: center !important;
                    position: relative !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item::before {
                    content: "" !important;
                    display: inline-block !important;
                    width: 4px !important;
                    height: 4px !important;
                    border-radius: 50% !important;
                    background: rgba(255, 255, 255, 0.35) !important;
                    margin-right: 8px !important;
                    transition: all 0.2s ease !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item:hover {
                    color: #ffffff !important;
                    background: rgba(255, 255, 255, 0.07) !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item:hover::before {
                    background: #206bc4 !important;
                    transform: scale(1.3) !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item.active {
                    color: #ffffff !important;
                    font-weight: 600 !important;
                    background: rgba(32, 107, 196, 0.35) !important;
                }
                #sidebar-menu .nav-item#cms-plugins-mer .dropdown > .dropdown-menu a.dropdown-item.active::before {
                    background: #206bc4 !important;
                }
            </style>';
            try {
                $posUrl = \Illuminate\Support\Facades\Route::has('mer.orders.index')
                    ? route('mer.orders.index', ['action' => 'pos'])
                    : url('admin/mer/orders?action=pos');

                if (view()->exists('plugins/mer::partials.pos-header-button')) {
                    $html = view('plugins/mer::partials.pos-header-button', compact('posUrl'))->render();
                    return ($options ?? '') . $style . $html;
                }
            } catch (\Throwable) {
                // Ignore silent fail
            }
            return ($options ?? '') . $style;
        }, 125);

        DashboardMenu::default()->beforeRetrieving(function (): void {
            try {
                $menu = DashboardMenu::make();

                // Helper tạo URL an toàn tuyệt đối
                $safeRouteUrl = function (?string $route, array $routeParams = [], ?string $fallbackUrl = null): string {
                    try {
                        if ($route && \Illuminate\Support\Facades\Route::has($route)) {
                            return route($route, $routeParams);
                        }
                    } catch (\Throwable) {
                    }
                    if ($fallbackUrl) {
                        return $fallbackUrl;
                    }
                    return isset($routeParams['slug']) ? url('admin/mer/feature/' . $routeParams['slug']) : url('admin/mer');
                };

                // Helper tạo mục Menu
                $createItem = function (string $id, int $priority, ?string $parentId, string $key, string $icon, ?string $route = null, array $routeParams = [], ?string $url = null, array $permissions = ['mer.index']) use ($safeRouteUrl) {
                    $name = trans('plugins/mer::mer.' . $key);
                    if ($name === 'plugins/mer::mer.' . $key) {
                        $name = __($key);
                    }

                    $m = DashboardMenuItem::make()
                        ->id($id)
                        ->priority($priority)
                        ->name($name)
                        ->icon($icon)
                        ->permissions($permissions);

                    if ($parentId) {
                        $m->parentId($parentId);
                    }

                    $targetUrl = $url ?: $safeRouteUrl($route, $routeParams);
                    if ($targetUrl) {
                        $m->url(fn () => $targetUrl);
                    }

                    return $m;
                };

                // Chuẩn bị các Route và URL an toàn cho các phân hệ
                $prodRoute = \Illuminate\Support\Facades\Route::has('products.index') ? 'products.index' : 'mer.dashboard';
                $orderSettingRoute = \Illuminate\Support\Facades\Route::has('mer.orders.settings')
                    ? 'mer.orders.settings'
                    : (\Illuminate\Support\Facades\Route::has('ecommerce.settings.shipping') ? 'ecommerce.settings.shipping' : 'mer.feature');
                $locRoute = \Illuminate\Support\Facades\Route::has('country.index') ? 'country.index' : 'mer.feature';
                $custUrl = $safeRouteUrl('customers.index', [], url('admin/ecommerce/customers'));
                $contactRoute = \Illuminate\Support\Facades\Route::has('contacts.index') ? 'contacts.index' : 'mer.feature';
                $newsletterRoute = \Illuminate\Support\Facades\Route::has('newsletter.index') ? 'newsletter.index' : 'mer.feature';
                $gatewayRoute = \Illuminate\Support\Facades\Route::has('payments.methods') ? 'payments.methods' : 'mer.feature';
                $contentRoute = \Illuminate\Support\Facades\Route::has('posts.index') ? 'posts.index' : 'mer.feature';
                $transRoute = \Illuminate\Support\Facades\Route::has('translations.index') ? 'translations.index' : 'mer.feature';
                $socialRoute = \Illuminate\Support\Facades\Route::has('social-login.settings') ? 'social-login.settings' : 'mer.feature';

                // ══════════════════════════════════════════════════════════════════
                // 1. MENU CẤP 1 (GỐC TRÊN SIDEBAR): PLUGIN MER
                // ══════════════════════════════════════════════════════════════════
                $menu->registerItem($createItem('cms-plugins-mer', 30, null, 'plugin_mer_title', 'ti ti-layout-grid', 'mer.dashboard'));

                // ══════════════════════════════════════════════════════════════════
                // 2. DUY NHẤT 1 CẤP SUB-MENU TRỰC TIẾP CỦA PLUGIN MER (THEO CÁC NHÓM)
                // ══════════════════════════════════════════════════════════════════

                // ─── 2.1 Bảng điều khiển & Báo cáo (Dashboard) ───
                $menu->registerItem($createItem('cms-plugins-mer-dashboard', 10, 'cms-plugins-mer', 'menu_section_dashboard', 'ti ti-layout-dashboard', 'mer.dashboard'));
                $analyticsRoute = \Illuminate\Support\Facades\Route::has('mer.analytics.index') ? 'mer.analytics.index' : 'mer.feature';
                $menu->registerItem($createItem('cms-plugins-mer-dashboard-analytics', 20, 'cms-plugins-mer', 'menu_dashboard_analytics', 'ti ti-chart-dots', $analyticsRoute, $analyticsRoute === 'mer.feature' ? ['slug' => 'analytics'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-dashboard-alerts', 30, 'cms-plugins-mer', 'menu_dashboard_alerts', 'ti ti-bell-ringing', 'mer.alerts.index'));
                $menu->registerItem($createItem('cms-plugins-mer-dashboard-daily', 40, 'cms-plugins-mer', 'menu_dashboard_daily', 'ti ti-calendar-stats', 'mer.daily-report.index'));

                // ─── 2.2 Nhóm Đơn hàng (Orders) ───
                $menu->registerItem($createItem('cms-plugins-mer-orders-manage', 100, 'cms-plugins-mer', 'orders_manage_all', 'ti ti-shopping-cart', 'mer.orders.index'));
                $menu->registerItem($createItem('cms-plugins-mer-orders-pos', 110, 'cms-plugins-mer', 'orders_quick_pos', 'ti ti-device-desktop-analytics', null, [], url('admin/mer/orders?action=pos')));
                $menu->registerItem($createItem('cms-plugins-mer-orders-pending', 120, 'cms-plugins-mer', 'orders_pending', 'ti ti-clock-pause', null, [], url('admin/mer/orders?status=pending')));
                $menu->registerItem($createItem('cms-plugins-mer-orders-processing', 130, 'cms-plugins-mer', 'orders_processing', 'ti ti-package', null, [], url('admin/mer/orders?status=processing')));
                $menu->registerItem($createItem('cms-plugins-mer-orders-returns', 140, 'cms-plugins-mer', 'orders_returns', 'ti ti-receipt-refund', \Illuminate\Support\Facades\Route::has('order_returns.index') ? 'order_returns.index' : 'mer.feature', \Illuminate\Support\Facades\Route::has('order_returns.index') ? [] : ['slug' => 'order-returns']));
                $menu->registerItem($createItem('cms-plugins-mer-orders-invoices', 150, 'cms-plugins-mer', 'orders_invoices', 'ti ti-file-invoice', \Illuminate\Support\Facades\Route::has('ecommerce.invoice.index') ? 'ecommerce.invoice.index' : 'mer.feature', \Illuminate\Support\Facades\Route::has('ecommerce.invoice.index') ? [] : ['slug' => 'order-payments']));

                // ─── 2.3 Nhóm Giao hàng & Vận chuyển (Shipping) ───
                $menu->registerItem($createItem('cms-plugins-mer-shipping-shipments', 200, 'cms-plugins-mer', 'shipping_shipments', 'ti ti-truck-delivery', \Illuminate\Support\Facades\Route::has('ecommerce.shipments.index') ? 'ecommerce.shipments.index' : 'mer.feature', \Illuminate\Support\Facades\Route::has('ecommerce.shipments.index') ? [] : ['slug' => 'shipping-settings']));
                $menu->registerItem($createItem('cms-plugins-mer-shipping-settings', 210, 'cms-plugins-mer', 'orders_settings', 'ti ti-truck-loading', $orderSettingRoute, $orderSettingRoute === 'mer.feature' ? ['slug' => 'shipping-settings'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-shipping-locations', 220, 'cms-plugins-mer', 'orders_locations', 'ti ti-map-pin', $locRoute, $locRoute === 'mer.feature' ? ['slug' => 'locations'] : []));

                // ─── 2.4 Nhóm Sản phẩm (Products) ───
                $menu->registerItem($createItem('cms-plugins-mer-products-manage', 300, 'cms-plugins-mer', 'products_all', 'ti ti-box', $prodRoute));
                $menu->registerItem($createItem('cms-plugins-mer-products-fast-import', 310, 'cms-plugins-mer', 'products_fast_import', 'ti ti-sparkles', 'mer.fast-import.index'));
                $menu->registerItem($createItem('cms-plugins-mer-products-categories', 320, 'cms-plugins-mer', 'products_categories', 'ti ti-category', \Illuminate\Support\Facades\Route::has('product-categories.index') ? 'product-categories.index' : 'mer.feature', \Illuminate\Support\Facades\Route::has('product-categories.index') ? [] : ['slug' => 'product-categories']));
                $menu->registerItem($createItem('cms-plugins-mer-products-attributes', 330, 'cms-plugins-mer', 'products_attributes', 'ti ti-adjustments-horizontal', \Illuminate\Support\Facades\Route::has('product-attribute-sets.index') ? 'product-attribute-sets.index' : 'mer.feature', \Illuminate\Support\Facades\Route::has('product-attribute-sets.index') ? [] : ['slug' => 'product-attributes']));
                $menu->registerItem($createItem('cms-plugins-mer-products-tags', 335, 'cms-plugins-mer', 'products_tags', 'ti ti-tags', 'mer.tags.index'));
                $menu->registerItem($createItem('cms-plugins-mer-products-combos', 340, 'cms-plugins-mer', 'products_combos', 'ti ti-package-export', 'mer.feature', ['slug' => 'product-combos']));
                $menu->registerItem($createItem('cms-plugins-mer-products-prices', 350, 'cms-plugins-mer', 'products_prices', 'ti ti-receipt-tax', 'mer.feature', ['slug' => 'price-books']));

                // ─── 2.5 Nhóm Kho hàng & Tồn kho (Inventory) ───
                $menu->registerItem($createItem('cms-plugins-mer-inventory-warehouses', 390, 'cms-plugins-mer', 'inventory_warehouses', 'ti ti-building-warehouse', 'mer.warehouses.index'));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-stock', 400, 'cms-plugins-mer', 'inventory_stock', 'ti ti-stack-2', 'mer.warehouses.index'));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-import', 410, 'cms-plugins-mer', 'menu_inventory_import', 'ti ti-database-import', 'mer.import.index'));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-export', 420, 'cms-plugins-mer', 'inventory_export', 'ti ti-arrow-up-right', 'mer.feature', ['slug' => 'inventory-export']));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-transfer', 430, 'cms-plugins-mer', 'inventory_transfer', 'ti ti-arrows-left-right', 'mer.warehouses.index'));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-audit', 440, 'cms-plugins-mer', 'inventory_audit', 'ti ti-clipboard-check', 'mer.feature', ['slug' => 'inventory-audit']));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-batches', 450, 'cms-plugins-mer', 'inventory_batches', 'ti ti-barcode', 'mer.feature', ['slug' => 'inventory-batches']));
                $menu->registerItem($createItem('cms-plugins-mer-inventory-suppliers', 460, 'cms-plugins-mer', 'inventory_suppliers', 'ti ti-truck-loading', 'mer.feature', ['slug' => 'inventory-suppliers']));

                // ─── 2.6 Nhóm Khách hàng & CRM (Customers) ───
                $menu->registerItem($createItem('cms-plugins-mer-customers-list', 500, 'cms-plugins-mer', 'customers_list', 'ti ti-users', null, [], $custUrl));
                $menu->registerItem($createItem('cms-plugins-mer-customers-tiers', 510, 'cms-plugins-mer', 'customers_tiers', 'ti ti-award', 'mer.feature', ['slug' => 'customer-tiers']));
                $menu->registerItem($createItem('cms-plugins-mer-customers-debts', 520, 'cms-plugins-mer', 'customers_debts', 'ti ti-file-dollar', 'mer.feature', ['slug' => 'customer-debts']));
                $menu->registerItem($createItem('cms-plugins-mer-customers-care', 530, 'cms-plugins-mer', 'customers_care', 'ti ti-headset', 'mer.feature', ['slug' => 'customer-care']));
                $menu->registerItem($createItem('cms-plugins-mer-customers-contacts', 540, 'cms-plugins-mer', 'customers_contacts', 'ti ti-mail', $contactRoute, $contactRoute === 'mer.feature' ? ['slug' => 'contacts'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-customers-newsletters', 550, 'cms-plugins-mer', 'customers_newsletters', 'ti ti-mailbox', $newsletterRoute, $newsletterRoute === 'mer.feature' ? ['slug' => 'newsletters'] : []));

                // ─── 2.7 Nhóm Tài chính & Sổ quỹ (Finance) ───
                $menu->registerItem($createItem('cms-plugins-mer-finance-cashbook', 600, 'cms-plugins-mer', 'finance_cashbook', 'ti ti-cash-banknote', 'mer.feature', ['slug' => 'finance-cashbook']));
                $menu->registerItem($createItem('cms-plugins-mer-finance-receipts', 610, 'cms-plugins-mer', 'finance_receipts', 'ti ti-cash', 'mer.feature', ['slug' => 'finance-receipts']));
                $menu->registerItem($createItem('cms-plugins-mer-finance-expenses', 620, 'cms-plugins-mer', 'finance_expenses', 'ti ti-credit-card-off', 'mer.feature', ['slug' => 'finance-expenses']));
                $menu->registerItem($createItem('cms-plugins-mer-finance-debts', 630, 'cms-plugins-mer', 'finance_debts', 'ti ti-calculator', 'mer.feature', ['slug' => 'finance-debts']));
                $menu->registerItem($createItem('cms-plugins-mer-finance-reconciliation', 640, 'cms-plugins-mer', 'finance_reconciliation', 'ti ti-arrows-diff', 'mer.feature', ['slug' => 'finance-reconciliation']));
                $menu->registerItem($createItem('cms-plugins-mer-finance-gateways', 650, 'cms-plugins-mer', 'finance_gateways', 'ti ti-brand-paypal', $gatewayRoute, $gatewayRoute === 'mer.feature' ? ['slug' => 'payment-gateways'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-finance-tax', 660, 'cms-plugins-mer', 'finance_tax', 'ti ti-file-certificate', 'mer.feature', ['slug' => 'finance-tax']));

                // ─── 2.8 Nhóm Tiếp thị & Affiliate (Affiliate) ───
                $menu->registerItem($createItem('cms-plugins-mer-affiliate-dashboard', 700, 'cms-plugins-mer', 'affiliate_dashboard', 'ti ti-affiliate', 'mer.affiliate.index'));
                $menu->registerItem($createItem('cms-plugins-mer-affiliate-commissions', 710, 'cms-plugins-mer', 'affiliate_commissions', 'ti ti-coins', null, [], url('admin/mer/affiliate?tab=commissions')));
                $menu->registerItem($createItem('cms-plugins-mer-affiliate-withdrawals', 720, 'cms-plugins-mer', 'affiliate_withdrawals', 'ti ti-receipt-tax', null, [], url('admin/mer/affiliate?tab=withdrawals')));
                $menu->registerItem($createItem('cms-plugins-mer-affiliate-campaigns', 730, 'cms-plugins-mer', 'affiliate_campaigns', 'ti ti-flag-star', null, [], url('admin/mer/affiliate?tab=campaigns')));
                $menu->registerItem($createItem('cms-plugins-mer-affiliate-seo', 740, 'cms-plugins-mer', 'marketing_seo_tracking', 'ti ti-ad-2', 'mer.seo-tracking.index'));

                // ─── 2.9 Nhóm Crawler & Thu thập dữ liệu (Scrapers) ───
                $menu->registerItem($createItem('cms-plugins-mer-scrapers-news', 800, 'cms-plugins-mer', 'scrapers_news', 'ti ti-news', 'mer.scraper.index'));
                $menu->registerItem($createItem('cms-plugins-mer-scrapers-wifipro', 810, 'cms-plugins-mer', 'scrapers_wifipro', 'ti ti-wifi', 'mer.scrape-wifipro.index'));
                $menu->registerItem($createItem('cms-plugins-mer-scrapers-shopcom', 820, 'cms-plugins-mer', 'scrapers_shopcom', 'ti ti-building-store', 'mer.scrape-shopcom.index'));
                $menu->registerItem($createItem('cms-plugins-mer-scrapers-logs', 830, 'cms-plugins-mer', 'scrapers_logs', 'ti ti-file-text', 'mer.scraper.logs'));

                // ─── 2.10 Nhóm Quản trị Nội dung & CMS (Content) ───
                $menu->registerItem($createItem('cms-plugins-mer-content-posts', 900, 'cms-plugins-mer', 'menu_content_posts', 'ti ti-article', $contentRoute, $contentRoute === 'mer.feature' ? ['slug' => 'posts'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-content-categories', 910, 'cms-plugins-mer', 'menu_content_categories', 'ti ti-category-2', \Illuminate\Support\Facades\Route::has('categories.index') ? 'categories.index' : 'mer.feature', ['slug' => 'post-categories']));
                $menu->registerItem($createItem('cms-plugins-mer-content-sliders', 920, 'cms-plugins-mer', 'menu_content_sliders', 'ti ti-slideshow', \Illuminate\Support\Facades\Route::has('simple-slider.index') ? 'simple-slider.index' : 'mer.feature', ['slug' => 'sliders']));
                $menu->registerItem($createItem('cms-plugins-mer-content-faqs', 930, 'cms-plugins-mer', 'menu_content_faqs', 'ti ti-help-circle', \Illuminate\Support\Facades\Route::has('faq.index') ? 'faq.index' : 'mer.feature', ['slug' => 'faqs']));
                $menu->registerItem($createItem('cms-plugins-mer-content-galleries', 940, 'cms-plugins-mer', 'menu_content_galleries', 'ti ti-photo', \Illuminate\Support\Facades\Route::has('galleries.index') ? 'galleries.index' : 'mer.feature', ['slug' => 'galleries']));
                $menu->registerItem($createItem('cms-plugins-mer-content-testimonials', 950, 'cms-plugins-mer', 'menu_content_testimonials', 'ti ti-message-2-star', \Illuminate\Support\Facades\Route::has('testimonial.index') ? 'testimonial.index' : 'mer.feature', ['slug' => 'testimonials']));
                $menu->registerItem($createItem('cms-plugins-mer-content-blocks', 960, 'cms-plugins-mer', 'menu_content_blocks', 'ti ti-layout-grid-add', \Illuminate\Support\Facades\Route::has('block.index') ? 'block.index' : 'mer.feature', ['slug' => 'blocks']));
                $menu->registerItem($createItem('cms-plugins-mer-content-comments', 970, 'cms-plugins-mer', 'menu_content_comments', 'ti ti-messages', \Illuminate\Support\Facades\Route::has('fob-comment.index') ? 'fob-comment.index' : 'mer.feature', ['slug' => 'comments']));

                // ─── 2.11 Nhóm RESTful API Engine (APIs) ───
                $menu->registerItem($createItem('cms-plugins-mer-api-endpoints', 1000, 'cms-plugins-mer', 'api_endpoints', 'ti ti-api', 'mer.apis.index'));
                $menu->registerItem($createItem('cms-plugins-mer-api-keys', 1010, 'cms-plugins-mer', 'api_keys', 'ti ti-key', 'mer.permissions'));
                $menu->registerItem($createItem('cms-plugins-mer-api-logs', 1020, 'cms-plugins-mer', 'api_logs', 'ti ti-terminal-2', 'mer.logs'));
                $menu->registerItem($createItem('cms-plugins-mer-api-docs', 1030, 'cms-plugins-mer', 'api_docs', 'ti ti-book', null, [], url('docs/v2')));

                // ─── 2.12 Nhóm Cài đặt hệ thống (Settings) ───
                $menu->registerItem($createItem('cms-plugins-mer-settings-general', 1100, 'cms-plugins-mer', 'settings_general', 'ti ti-settings', 'mer.settings'));
                $menu->registerItem($createItem('cms-plugins-mer-settings-plugins', 1105, 'cms-plugins-mer', 'menu_settings_plugins', 'ti ti-plug', 'mer.plugins.index'));
                $menu->registerItem($createItem('cms-plugins-mer-settings-cron', 1110, 'cms-plugins-mer', 'settings_cron', 'ti ti-clock-play', 'mer.cron.index'));
                $menu->registerItem($createItem('cms-plugins-mer-settings-backup', 1120, 'cms-plugins-mer', 'settings_backup', 'ti ti-database-export', 'mer.feature', ['slug' => 'backup']));
                $menu->registerItem($createItem('cms-plugins-mer-settings-templates', 1130, 'cms-plugins-mer', 'settings_templates', 'ti ti-printer', 'mer.feature', ['slug' => 'settings-print-templates']));
                $menu->registerItem($createItem('cms-plugins-mer-settings-translations', 1140, 'cms-plugins-mer', 'settings_translations', 'ti ti-language', $transRoute, $transRoute === 'mer.feature' ? ['slug' => 'translations'] : []));
                $menu->registerItem($createItem('cms-plugins-mer-settings-social-login', 1150, 'cms-plugins-mer', 'settings_social_login', 'ti ti-brand-google', $socialRoute, $socialRoute === 'mer.feature' ? ['slug' => 'social-login'] : []));

            } catch (\Throwable $e) {
                report($e);
            }
        });

        // Cron Scheduling động theo cấu hình MER
        $this->callAfterResolving(Schedule::class, function (Schedule $schedule): void {
            // 1. Content Scraper
            if (setting('mer_cron_scrape_content_enabled', 1)) {
                $interval = setting('mer_cron_scrape_content_interval', 'everyMinute');
                $this->applyScheduleInterval($schedule->command('mer:scrape')->withoutOverlapping(), $interval);
            }

            // 2. Shopcom Scraper
            if (setting('mer_scrape_shopcom_enabled', 0)) {
                $interval = setting('mer_scrape_shopcom_interval', 'hourly');
                $this->applyScheduleInterval($schedule->command('mer:scrape-shopcom')->withoutOverlapping(), $interval);
            }

            // 3. Clean Posts
            if (setting('mer_cron_clean_posts_enabled', 1)) {
                $interval = setting('mer_cron_clean_posts_interval', 'hourly');
                $this->applyScheduleInterval($schedule->command('mer:clean-posts --force')->withoutOverlapping(), $interval);
            }

            // 4. Sync Products Gallery
            if (setting('mer_cron_sync_products_enabled', 0)) {
                $interval = setting('mer_cron_sync_products_interval', 'daily');
                $this->applyScheduleInterval($schedule->command('mer:sync-products')->withoutOverlapping(), $interval);
            }

            // 5. Optimize Speed
            if (setting('mer_cron_optimize_speed_enabled', 0)) {
                $interval = setting('mer_cron_optimize_speed_interval', 'weekly');
                $this->applyScheduleInterval($schedule->command('mer:optimize-speed')->withoutOverlapping(), $interval);
            }

            // 6. Wifipro Scraper (Category, SEO, Meta Keywords, Products & Gallery)
            if (setting('mer_scrape_wifipro_enabled', 0)) {
                $interval = setting('mer_scrape_wifipro_interval', 'hourly');
                $this->applyScheduleInterval($schedule->command('mer:scrape-wifipro')->withoutOverlapping(), $interval);
            }

            // 7. Organize Product Categories (Structure, SEO & Default Image)
            if (setting('mer_cron_organize_categories_enabled', 0)) {
                $interval = setting('mer_cron_organize_categories_interval', 'daily');
                $this->applyScheduleInterval($schedule->command('mer:organize-categories')->withoutOverlapping(), $interval);
            }

            // 8. Organize Products (Categories, Tags, Brands, SEO, Default Image & Related)
            if (setting('mer_cron_organize_products_enabled', 0)) {
                $interval = setting('mer_cron_organize_products_interval', 'daily');
                $this->applyScheduleInterval($schedule->command('mer:organize-products')->withoutOverlapping(), $interval);
            }

            // 9. Deduplicate Product Collections (Merge duplicates, keep only 1 canonical collection)
            if (setting('mer_cron_deduplicate_collections_enabled', 1)) {
                $interval = setting('mer_cron_deduplicate_collections_interval', 'daily');
                $this->applyScheduleInterval($schedule->command('mer:deduplicate-collections')->withoutOverlapping(), $interval);
            }

            // 10. Comprehensive Organize All Products & Categories
            if (setting('mer_cron_comprehensive_organize_enabled', 1)) {
                $interval = setting('mer_cron_comprehensive_organize_interval', 'daily');
                $this->applyScheduleInterval($schedule->command('mer:comprehensive-organize')->withoutOverlapping(), $interval);
            }

            // 11. Settle Affiliate Commissions (daily)
            $schedule->command('mer:settle-affiliate')->daily()->withoutOverlapping();
        });

        PanelSectionManager::default()->beforeRendering(function (): void {
            PanelSectionManager::registerItem(
                SettingOthersPanelSection::class,
                fn () => PanelSectionItem::make('mer')
                    ->setTitle('plugins/mer::mer.name')
                    ->withIcon('ti ti-api')
                    ->withDescription('plugins/mer::mer.description')
                    ->withPriority(150)
                    ->withRoute('mer.settings')
                    ->withPermission('mer.settings')
            );
        });
    }

    protected function applyScheduleInterval($event, string $interval): void
    {
        switch ($interval) {
            case 'everyMinute':
                $event->everyMinute();
                break;
            case 'everyFiveMinutes':
                $event->everyFiveMinutes();
                break;
            case 'everyFifteenMinutes':
                $event->everyFifteenMinutes();
                break;
            case 'everyThirtyMinutes':
                $event->everyThirtyMinutes();
                break;
            case 'everyTwoHours':
                $event->cron('0 */2 * * *');
                break;
            case 'everySixHours':
                $event->cron('0 */6 * * *');
                break;
            case 'twiceDaily':
                $event->twiceDaily();
                break;
            case 'daily':
                $event->daily();
                break;
            case 'weekly':
                $event->weekly();
                break;
            case 'hourly':
            default:
                $event->hourly();
                break;
        }
    }
}
