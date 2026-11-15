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
                // 2. CÁC NHÓM PHÂN HỆ SUB-MENU ĐIỀU HÀNH LÕI CỦA PLUGIN MER (HUB ARCHITECTURE)
                // ══════════════════════════════════════════════════════════════════

                // ─── 2.1 Bảng Điều Khiển & Giám Sát (Dashboard, KPI, Analytics, Alerts, Daily) ───
                $menu->registerItem($createItem('cms-plugins-mer-dashboard', 10, 'cms-plugins-mer', 'hub_dashboard', 'ti ti-layout-dashboard', 'mer.dashboard'));

                // ─── 2.2 Thương Mại & Bán Hàng (Orders, POS, Invoices, Shipments, Returns) ───
                $menu->registerItem($createItem('cms-plugins-mer-commerce', 20, 'cms-plugins-mer', 'hub_commerce', 'ti ti-shopping-cart', 'mer.orders.index'));

                // ─── 2.3 Sản Phẩm & Đa Kho Hàng (Products, Multi-Warehouse, Stock, Batches, Categories) ───
                $menu->registerItem($createItem('cms-plugins-mer-inventory', 30, 'cms-plugins-mer', 'hub_inventory', 'ti ti-building-warehouse', 'mer.warehouses.index'));

                // ─── 2.4 RESTful API Engine (Endpoints, API Keys, Permissions, Live Tester, Docs v2) ───
                $menu->registerItem($createItem('cms-plugins-mer-api', 40, 'cms-plugins-mer', 'hub_api', 'ti ti-api', 'mer.apis.index'));

                // ─── 2.5 Dữ Liệu & Crawler Tự Động (Cron Jobs, Scraper News, Wifipro, Shopcom, Logs) ───
                $menu->registerItem($createItem('cms-plugins-mer-data', 50, 'cms-plugins-mer', 'hub_data', 'ti ti-database-import', 'mer.cron.index'));

                // ─── 2.6 Cài Đặt & Quản Lý Plugin (36 Plugins Manager, Affiliate, Settings, Backups) ───
                $menu->registerItem($createItem('cms-plugins-mer-system', 60, 'cms-plugins-mer', 'hub_settings', 'ti ti-settings', 'mer.plugins.index'));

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
