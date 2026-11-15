<?php

namespace Botble\Mer\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

/**
 * Build meta payload (routes, urls, csrf, page) dùng chung cho mọi trang Vue.
 * Nếu user chưa đăng nhập vào admin -> tự động redirect trang đăng nhập.
 */
class MerPagePayload
{
    protected Request $request;

    protected array $data = [];

    protected string $page = 'dashboard';

    protected string $title = '';

    protected string $permission = 'mer.index';

    public function __construct(Request $request)
    {
        $this->request = $request;
    }

    public function setPage(string $page, string $title = ''): self
    {
        $this->page = $page;
        $this->title = $title;

        return $this;
    }

    public function requirePermission(string $permission): self
    {
        $this->permission = $permission;

        return $this;
    }

    public function setData(array $data): self
    {
        $this->data = $data;

        return $this;
    }

    public function withData(string $key, mixed $value): self
    {
        $this->data[$key] = $value;

        return $this;
    }

    public function render(): \Illuminate\Contracts\View\View
    {
        $this->requirePermission($this->permission);

        // Helper: generate parameterized and standard routes safely without throwing RouteNotFoundException or UrlGenerationException.
        $safeRoute = function (string $name, array $params = []): string {
            try {
                return Route::has($name) ? route($name, $params) : '';
            } catch (\Throwable) {
                return '';
            }
        };

        $rp = function (string $name, string $key = 'id'): string {
            try {
                return Route::has($name)
                    ? str_replace('__MER_PARAM__', '{param}', route($name, [$key => '__MER_PARAM__']))
                    : '';
            } catch (\Throwable) {
                return '';
            }
        };

        $safeUrl = function (string $routeName, string $fallback): string {
            try {
                return Route::has($routeName) ? route($routeName) : url($fallback);
            } catch (\Throwable) {
                return url($fallback);
            }
        };

        $routes = [
            'mer.dashboard' => $safeRoute('mer.dashboard'),
            'mer.dashboard.data' => $safeRoute('mer.dashboard.data'),
            'mer.feature' => $rp('mer.feature', 'slug'),
            'mer.orders.index' => $safeRoute('mer.orders.index'),
            'mer.orders.data' => $safeRoute('mer.orders.data'),
            'mer.orders.quick-create' => $safeRoute('mer.orders.quick-create'),
            'mer.orders.update-status' => $rp('mer.orders.update-status'),
            'customers.index' => $safeUrl('customers.index', 'admin/ecommerce/customers'),
            'shipping_methods.index' => Route::has('ecommerce.settings.shipping')
                ? $safeUrl('ecommerce.settings.shipping', 'admin/ecommerce/settings/shipping')
                : $safeUrl('shipping_methods.index', 'admin/settings/shipping'),
            'mer.apis.index' => $safeRoute('mer.apis.index'),
            'mer.apis.data' => $safeRoute('mer.apis.data'),
            'mer.apis.create' => $safeRoute('mer.apis.create'),
            'mer.apis.store' => $safeRoute('mer.apis.store'),
            'mer.apis.edit' => $rp('mer.apis.edit'),
            'mer.apis.update' => $rp('mer.apis.update'),
            'mer.apis.destroy' => $rp('mer.apis.destroy'),
            'mer.apis.toggle' => $rp('mer.apis.toggle'),
            'mer.apis.toggle-global' => $safeRoute('mer.apis.toggle-global'),
            'mer.apis.sync-defaults' => $safeRoute('mer.apis.sync-defaults'),
            'mer.apis.scan-system' => $safeRoute('mer.apis.scan-system'),
            'mer.apis.test' => $safeRoute('mer.apis.test'),
            'mer.apis.export' => $safeRoute('mer.apis.export'),
            'mer.apis.import' => $safeRoute('mer.apis.import'),
            'mer.docs.v2' => $safeUrl('mer.docs.v2', 'docs/v2'),
            'mer.settings' => $safeRoute('mer.settings'),
            'mer.settings.update' => $safeRoute('mer.settings.update'),
            'mer.plugins.index' => $safeRoute('mer.plugins.index'),
            'mer.plugins.data' => $safeRoute('mer.plugins.data'),
            'mer.plugins.toggle' => $safeRoute('mer.plugins.toggle'),
            'mer.permissions' => $safeRoute('mer.permissions'),
            'mer.permissions.data' => $safeRoute('mer.permissions.data'),
            'mer.permissions.store' => $safeRoute('mer.permissions.store'),
            'mer.permissions.destroy' => $rp('mer.permissions.destroy'),
            'mer.logs.destroy' => $rp('mer.logs.destroy'),
            'mer.logs.clear' => $safeRoute('mer.logs.clear'),
            'mer.seo-tracking.data' => $safeRoute('mer.seo-tracking.data'),
            'mer.seo-tracking.standardize' => $safeRoute('mer.seo-tracking.standardize'),
            'mer.seo-tracking.inspect' => $safeRoute('mer.seo-tracking.inspect'),
            'mer.seo-tracking.update' => $safeRoute('mer.seo-tracking.update'),
            'mer.seo-tracking.tracking-settings' => $safeRoute('mer.seo-tracking.tracking-settings'),
            'mer.seo-tracking.facebook-capi' => $safeRoute('mer.seo-tracking.facebook-capi'),
            'mer.cron.index' => $safeRoute('mer.cron.index'),
            'mer.cron.data' => $safeRoute('mer.cron.data'),
            'mer.cron.update' => $safeRoute('mer.cron.update'),
            'mer.cron.run' => $safeRoute('mer.cron.run'),
            'mer.cron.log' => $safeRoute('mer.cron.log'),
            'mer.cron.toggle-source' => $safeRoute('mer.cron.toggle-source'),
            'mer.cron.run-source' => $safeRoute('mer.cron.run-source'),
            'mer.cron.source-log' => $safeRoute('mer.cron.source-log'),
            'mer.cron.store-source' => $safeRoute('mer.cron.store-source'),
            'mer.cron.delete-source' => $rp('mer.cron.delete-source', 'source'),
            'mer.scrape-shopcom.update' => $safeRoute('mer.scrape-shopcom.update'),
            'mer.scrape-shopcom.run-now' => $safeRoute('mer.scrape-shopcom.run-now'),
            'mer.scrape-shopcom.sync-existing-products' => $safeRoute('mer.scrape-shopcom.sync-existing-products'),
            'mer.scrape-shopcom.update-all-inventory' => $safeRoute('mer.scrape-shopcom.update-all-inventory'),
            'mer.scrape-shopcom.fix-prices' => $safeRoute('mer.scrape-shopcom.fix-prices'),
            'mer.scrape-wifipro.update' => $safeRoute('mer.scrape-wifipro.update'),
            'mer.scrape-wifipro.run-now' => $safeRoute('mer.scrape-wifipro.run-now'),
            'mer.scrape-wifipro.sync-categories' => $safeRoute('mer.scrape-wifipro.sync-categories'),
            'mer.scrape-wifipro.log' => $safeRoute('mer.scrape-wifipro.log'),
            'mer.scrape-wifipro.data' => $safeRoute('mer.scrape-wifipro.data'),
            'mer.affiliate.index' => $safeRoute('mer.affiliate.index'),
            'mer.affiliate.data' => $safeRoute('mer.affiliate.data'),
            'mer.affiliate.settings.update' => $safeRoute('mer.affiliate.settings.update'),
            'mer.affiliate.rate-v2.toggle' => $safeRoute('mer.affiliate.rate-v2.toggle'),
            'mer.affiliate.rate-v2.save' => $safeRoute('mer.affiliate.rate-v2.save'),
            'mer.affiliate.rate-v1.toggle' => $safeRoute('mer.affiliate.rate-v1.toggle'),
            'mer.affiliate.rate-v1.save' => $safeRoute('mer.affiliate.rate-v1.save'),
            'mer.affiliate.badge.toggle' => $safeRoute('mer.affiliate.badge.toggle'),
            'mer.affiliate.badge.save' => $safeRoute('mer.affiliate.badge.save'),
            'mer.affiliate.partner-status' => $safeRoute('mer.affiliate.partner-status'),
            'mer.affiliate.withdrawals.action' => $safeRoute('mer.affiliate.withdrawals.action'),
            'mer.affiliate.withdrawals.request' => $safeRoute('mer.affiliate.withdrawals.request'),
            'mer.affiliate.campaigns.save' => $safeRoute('mer.affiliate.campaigns.save'),
            'mer.affiliate.campaigns.delete' => $safeRoute('mer.affiliate.campaigns.delete'),
            'mer.affiliate.settle' => $safeRoute('mer.affiliate.settle'),
            'mer.import.index' => $safeRoute('mer.import.index'),
            'mer.import.stats' => $safeRoute('mer.import.stats'),
            'mer.import.run' => $safeRoute('mer.import.run'),
            'mer.fast-import.index' => $safeRoute('mer.fast-import.index'),
            'mer.fast-import.preview' => $safeRoute('mer.fast-import.preview'),
            'mer.fast-import.process' => $safeRoute('mer.fast-import.process'),
            'mer.scraper.index' => $safeRoute('mer.scraper.index'),
            'mer.scraper.create' => $safeRoute('mer.scraper.create'),
            'mer.scraper.store' => $safeRoute('mer.scraper.store'),
            'mer.scraper.update' => $rp('mer.scraper.update', 'source'),
            'mer.scraper.destroy' => $rp('mer.scraper.destroy', 'source'),
            'mer.scraper.run-all' => $safeRoute('mer.scraper.run-all'),
            'mer.scraper.clean-posts' => $safeRoute('mer.scraper.clean-posts'),
            'mer.scraper.run-now' => $rp('mer.scraper.run-now', 'source'),
            'mer.scraper.test' => $safeRoute('mer.scraper.test'),
            'mer.scraper.data' => $safeRoute('mer.scraper.data'),
            'mer.scraper.logs-data' => $rp('mer.scraper.logs-data', 'source'),
            'mer.analytics.index' => $safeRoute('mer.analytics.index'),
            'mer.analytics.data' => $safeRoute('mer.analytics.data'),
            'mer.alerts.index' => $safeRoute('mer.alerts.index'),
            'mer.alerts.data' => $safeRoute('mer.alerts.data'),
            'mer.daily-report.index' => $safeRoute('mer.daily-report.index'),
            'mer.daily-report.data' => $safeRoute('mer.daily-report.data'),
            'mer.warehouses.index' => $safeRoute('mer.warehouses.index'),
            'mer.warehouses.data' => $safeRoute('mer.warehouses.data'),
            'mer.warehouses.store' => $safeRoute('mer.warehouses.store'),
            'mer.warehouses.update' => $rp('mer.warehouses.update', 'id'),
            'mer.warehouses.delete' => $rp('mer.warehouses.delete', 'id'),
            'mer.warehouses.inventory.update' => $safeRoute('mer.warehouses.inventory.update'),
            'mer.warehouses.transfer' => $safeRoute('mer.warehouses.transfer'),
            'mer.warehouses.transfer.status' => $rp('mer.warehouses.transfer.status', 'id'),
            'mer.tags.index' => $safeRoute('mer.tags.index'),
            'mer.tags.data' => $safeRoute('mer.tags.data'),
            'mer.tags.store' => $safeRoute('mer.tags.store'),
            'mer.tags.update' => $rp('mer.tags.update', 'id'),
            'mer.tags.delete' => $rp('mer.tags.delete', 'id'),
            'mer.tags.sync' => $safeRoute('mer.tags.sync'),
            'mer.tags.batch-assign' => $safeRoute('mer.tags.batch-assign'),
        ];

        return view('plugins/mer::shell', [
            'payload' => [
                'meta' => [
                    'page' => $this->page,
                    'title' => html_entity_decode(str_replace('&amp;', '&', $this->title), ENT_QUOTES | ENT_HTML5, 'UTF-8'),
                    'routes' => $routes,
                    'urls' => [
                        'base' => url('/'),
                        'base_api' => url('/api/v2'),
                    ],
                    'csrf' => csrf_token(),
                    'authId' => auth()->id(),
                    'locale' => app()->getLocale(),
                    'locales' => self::getLocaleOptions(),
                    'trans' => self::getTranslations(),
                ],
                'data' => $this->data,
            ],
        ]);
    }

    public static function getTranslations(): array
    {
        $langDir = __DIR__ . '/../../resources/lang';

        // Ship the raw dictionary: the client resolves `mer.` / namespace prefixes
        // in `t()`, so returning 7 aliases per key used to inflate the page payload ~3x.
        return (new \Botble\Mer\Services\TranslationDictionary($langDir))->read(app()->getLocale());
    }

    /**
     * Locales are discovered from resources/lang/*.json, so adding fr.json/de.json
     * is enough to make a new language selectable without touching the front-end.
     */
    public static function getLocaleOptions(): array
    {
        $labels = [
            'vi' => 'Tiếng Việt',
            'en' => 'English',
            'fr' => 'Français',
            'de' => 'Deutsch',
            'ja' => '日本語',
            'zh' => '中文',
            'ko' => '한국어',
            'th' => 'ไทย',
        ];
        $rtl = ['ar', 'fa', 'he', 'ur'];

        $directory = __DIR__ . '/../../resources/lang';
        $locales = (new \Botble\Mer\Services\TranslationDictionary($directory))->locales();

        return array_map(static fn (string $code): array => [
            'code' => $code,
            'name' => $labels[$code] ?? strtoupper($code),
            'dir' => in_array($code, $rtl, true) ? 'rtl' : 'ltr',
        ], $locales);
    }

    public static function paginateToArray($paginator): array
    {
        return [
            'data' => collect($paginator->items())->map(fn ($item) => is_array($item) ? $item : (method_exists($item, 'toArray') ? $item->toArray() : (array) $item))->all(),
            'total' => method_exists($paginator, 'total') ? $paginator->total() : count($paginator->items()),
            'per_page' => method_exists($paginator, 'perPage') ? $paginator->perPage() : 10,
            'current_page' => method_exists($paginator, 'currentPage') ? $paginator->currentPage() : 1,
            'last_page' => method_exists($paginator, 'lastPage') ? $paginator->lastPage() : 1,
            'from' => $paginator->firstItem(),
            'to' => $paginator->lastItem(),
        ];
    }

    public static function productsToArray($products): array
    {
        return collect($products)->map(function ($p) {
            return [
                'id' => $p->id,
                'name' => $p->name,
                'sku' => $p->sku,
                'price' => (float) $p->price,
                'image_url' => $p->image ? \RvMedia::getImageUrl($p->image, 'thumb') : null,
                'quantity' => (int) $p->quantity,
                'url' => $p->url ?? null,
                'edit_url' => \Route::has('products.edit') ? route('products.edit', $p->id) : null,
                'created_at' => $p->created_at?->toIso8601String(),
                'categories' => method_exists($p, 'categories') && $p->relationLoaded('categories')
                    ? $p->categories->pluck('name')->implode(', ')
                    : '',
            ];
        })->all();
    }
}
