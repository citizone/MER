<?php

namespace Botble\Mer\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;

class MerApiCheckCommand extends Command
{
    private const SAFE_SMOKE_FAKE_ID = 999999999;

    private const SAFE_SMOKE_FAKE_ORDER_CODE = 'SMOKE-ORDER-999999';

    protected $signature = 'mer:api:check
        {--base-url= : Base URL for smoke checks, defaults to APP_URL}
        {--api-key= : API key for X-API-KEY header}
        {--smoke : Perform smoke checks for all endpoint methods (safe mode for write methods)}
        {--output=storage/app/mer-api-audit/checklist.json : JSON report output path}';

    protected $description = 'Generate MER API checklist with real DB fixtures and optional smoke checks';

    public function handle(): int
    {
        $fixtures = $this->resolveFixtures();
        $routes = collect(Route::getRoutes())
            ->filter(fn ($route): bool => str_starts_with($route->uri(), 'api/v1/mer'))
            ->values();

        $baseUrl = rtrim((string) ($this->option('base-url') ?: config('app.url')), '/');
        $apiKey = (string) ($this->option('api-key') ?: 'xe5gtdPR8VvnEho1cxodziBmACQtxsJV');
        $smoke = (bool) $this->option('smoke');

        $items = $routes->map(function ($route) use ($fixtures, $smoke, $baseUrl, $apiKey): array {
            $methods = array_values(array_filter($route->methods(), fn (string $m): bool => $m !== 'HEAD'));
            $sampleUri = $this->buildSampleUri($route->uri(), $fixtures, false);

            $item = [
                'methods' => $methods,
                'uri' => $route->uri(),
                'name' => $route->getName(),
                'action' => $route->getActionName(),
                'sample_uri' => $sampleUri,
                'middleware' => array_values($route->middleware()),
            ];

            if ($smoke) {
                $smokeResults = [];

                foreach ($methods as $method) {
                    $safeForWrite = in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true);
                    $smokeUri = $this->buildSampleUri($route->uri(), $fixtures, $safeForWrite);
                    $body = $this->buildSmokeBody($method, $route->uri(), $fixtures);

                    $response = Http::timeout(20)
                        ->acceptJson()
                        ->withoutVerifying()
                        ->withHeaders([
                            'X-API-KEY' => $apiKey,
                        ])
                        ->send($method, $baseUrl . '/' . ltrim($smokeUri, '/'), [
                            'json' => $body,
                        ]);

                    $smokeResults[$method] = [
                        'status' => $response->status(),
                        'ok' => $response->status() >= 200 && $response->status() < 500,
                        'safe_mode' => $safeForWrite,
                        'sample_uri' => $smokeUri,
                    ];
                }

                $item['smoke'] = $smokeResults;
            }

            return $item;
        })->all();

        $smokeResults = collect($items)
            ->reduce(function (array $carry, array $item): array {
                if (! array_key_exists('smoke', $item) || ! is_array($item['smoke'])) {
                    return $carry;
                }

                foreach ($item['smoke'] as $result) {
                    $carry[] = $result;
                }

                return $carry;
            }, []);

        $report = [
            'generated_at' => now()->toIso8601String(),
            'base_url' => $baseUrl,
            'fixtures' => $fixtures,
            'summary' => [
                'total_routes' => count($items),
                'get_routes' => collect($items)->filter(fn (array $item): bool => in_array('GET', $item['methods'], true))->count(),
                'total_methods' => collect($items)->sum(fn (array $item): int => count($item['methods'])),
                'smoke_checked_routes' => collect($items)->filter(fn (array $item): bool => array_key_exists('smoke', $item))->count(),
                'smoke_checked_methods' => count($smokeResults),
                'smoke_failed_methods' => count(array_filter($smokeResults, fn (array $entry): bool => ($entry['ok'] ?? true) === false)),
            ],
            'routes' => $items,
        ];

        $output = (string) $this->option('output');
        $outputPath = str_starts_with($output, '/') ? $output : base_path($output);

        File::ensureDirectoryExists(dirname($outputPath));
        File::put($outputPath, json_encode($report, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));

        $this->info('MER API checklist generated: ' . $outputPath);
        $this->line(sprintf(
            'routes=%d, get_routes=%d, total_methods=%d, smoke_checked_routes=%d, smoke_checked_methods=%d, smoke_failed_methods=%d',
            $report['summary']['total_routes'],
            $report['summary']['get_routes'],
            $report['summary']['total_methods'],
            $report['summary']['smoke_checked_routes'],
            $report['summary']['smoke_checked_methods'],
            $report['summary']['smoke_failed_methods']
        ));

        if (! empty($fixtures['login_example'])) {
            $this->line('Login sample: ' . json_encode($fixtures['login_example'], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
        }

        return $report['summary']['smoke_failed_methods'] > 0 ? self::FAILURE : self::SUCCESS;
    }

    protected function resolveFixtures(): array
    {
        $customerRows = DB::table('mer_customers')
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->get(['id', 'email', 'password']);

        $customerByPassword = $customerRows->first(fn ($row): bool => Hash::check('123456', (string) $row->password));

        $duy = $customerRows->first(fn ($row): bool => strtolower((string) $row->email) === 'duy@gmail.com');

        $customer = $duy ?: $customerByPassword ?: $customerRows->first();

        $product = DB::table('mer_products')
            ->whereNull('deleted_at')
            ->where('status', 'published')
            ->orderBy('id')
            ->first(['id', 'slug', 'category_id']);

        $fixtures = [
            'customer_id' => $customer?->id ?: 1,
            'customer_email' => $customer?->email,
            'login_example' => $customer && Hash::check('123456', (string) $customer->password)
                ? ['email' => $customer->email, 'password' => '123456']
                : null,
            'product_id' => $product?->id ?: (DB::table('mer_products')->orderBy('id')->value('id') ?: 1),
            'product_slug' => $product?->slug,
            'product_category_id' => $product?->category_id ?: (DB::table('mer_product_categories')->orderBy('id')->value('id') ?: 1),
            'category_id' => DB::table('mer_categories')->orderBy('id')->value('id') ?: 1,
            'order_id' => DB::table('mer_orders')->orderBy('id')->value('id') ?: 1,
            'order_code' => DB::table('mer_orders')->orderBy('id')->value('order_code') ?: 'MER-ODR-00001',
            'payment_method_id' => DB::table('mer_payment_methods')->orderBy('id')->value('id') ?: 1,
            'payment_transaction_id' => DB::table('mer_payment_transactions')->orderBy('id')->value('id') ?: 1,
            'affiliate_link_id' => DB::table('mer_affiliate_links')->orderBy('id')->value('id') ?: 1,
            'affiliate_commission_id' => DB::table('mer_affiliate_commissions')->orderBy('id')->value('id') ?: 1,
            'affiliate_payout_id' => DB::table('mer_affiliate_payouts')->orderBy('id')->value('id') ?: 1,
            'order_log_id' => DB::table('mer_order_logs')->orderBy('id')->value('id') ?: 1,
            'customer_log_id' => DB::table('mer_customer_activity_logs')->orderBy('id')->value('id') ?: 1,
            'payment_log_id' => DB::table('mer_payment_logs')->orderBy('id')->value('id') ?: 1,
            'blog_id' => DB::table('mer_blog_posts')->orderBy('id')->value('id') ?: 1,
            'blog_slug' => DB::table('mer_blog_posts')->orderBy('id')->value('slug') ?: 'hoi-thao-thao-duoc',
            'frontend_page_key' => DB::table('mer_frontend_pages')->orderBy('id')->value('page_key') ?: 'home',
            'order_setting_key' => DB::table('mer_order_settings')->orderBy('id')->value('key') ?: 'shipping_config',
            'payment_setting_key' => DB::table('mer_payment_settings')->orderBy('id')->value('key') ?: 'bank_info',
            'admin_user_id' => DB::table('users')->orderBy('id')->value('id') ?: 1,
            'admin_role_id' => DB::table('roles')->orderBy('id')->value('id') ?: 1,
        ];

        return $fixtures;
    }

    protected function buildSampleUri(string $uri, array $fixtures, bool $safeForWrite): string
    {
        return preg_replace_callback('/\{([^}]+)\}/', function (array $matches) use ($uri, $fixtures, $safeForWrite): string {
            $param = $matches[1];

            if ($safeForWrite) {
                if ($param === 'order_code') {
                    return self::SAFE_SMOKE_FAKE_ORDER_CODE;
                }

                if ($param === 'pageKey') {
                    return 'smoke-page-not-found';
                }

                if ($param === 'slug') {
                    return 'smoke-slug-not-found';
                }

                if ($param === 'key') {
                    return 'smoke_key_not_found';
                }

                if ($param === 'resource') {
                    return 'products';
                }

                return (string) self::SAFE_SMOKE_FAKE_ID;
            }

            if ($param === 'order_code') {
                return (string) $fixtures['order_code'];
            }

            if ($param === 'pageKey') {
                return (string) $fixtures['frontend_page_key'];
            }

            if ($param === 'productId') {
                return (string) $fixtures['product_id'];
            }

            if ($param === 'key') {
                if (str_contains($uri, 'payment-setting')) {
                    return (string) $fixtures['payment_setting_key'];
                }

                return (string) $fixtures['order_setting_key'];
            }

            if ($param === 'slug') {
                if (str_contains($uri, 'blogs/slug')) {
                    return (string) $fixtures['blog_slug'];
                }

                return (string) ($fixtures['product_slug'] ?: 'sample-slug');
            }

            if ($param === 'resource') {
                return 'products';
            }

            if ($param !== 'id') {
                return '1';
            }

            if (str_contains($uri, 'payment-transaction')) {
                return (string) $fixtures['payment_transaction_id'];
            }

            if (str_contains($uri, 'payment-method')) {
                return (string) $fixtures['payment_method_id'];
            }

            if (str_contains($uri, 'payment-log')) {
                return (string) $fixtures['payment_log_id'];
            }

            if (str_contains($uri, 'order-log')) {
                return (string) $fixtures['order_log_id'];
            }

            if (str_contains($uri, 'order/')) {
                return (string) $fixtures['order_id'];
            }

            if (str_contains($uri, 'customers')) {
                return (string) $fixtures['customer_id'];
            }

            if (str_contains($uri, 'product')) {
                return (string) $fixtures['product_id'];
            }

            if (str_contains($uri, 'categories')) {
                return (string) $fixtures['category_id'];
            }

            if (str_contains($uri, 'affiliate/links')) {
                return (string) $fixtures['affiliate_link_id'];
            }

            if (str_contains($uri, 'affiliate/commissions')) {
                return (string) $fixtures['affiliate_commission_id'];
            }

            if (str_contains($uri, 'affiliate/payouts')) {
                return (string) $fixtures['affiliate_payout_id'];
            }

            if (str_contains($uri, 'blogs/id')) {
                return (string) $fixtures['blog_id'];
            }

            if (str_contains($uri, 'admin-hub/users')) {
                return (string) $fixtures['admin_user_id'];
            }

            if (str_contains($uri, 'admin-hub/roles')) {
                return (string) $fixtures['admin_role_id'];
            }

            if (str_contains($uri, 'logs')) {
                return (string) $fixtures['customer_log_id'];
            }

            return '1';
        }, $uri) ?: $uri;
    }

    protected function buildSmokeBody(string $method, string $uri, array $fixtures): array
    {
        if (! in_array($method, ['POST', 'PUT', 'PATCH', 'DELETE'], true)) {
            return [];
        }

        if (str_contains($uri, 'customer/login')) {
            return [
                'email' => (string) ($fixtures['customer_email'] ?: 'duy@gmail.com'),
                'password' => 'incorrect-smoke-password',
                'guest_token' => 'smoke-token',
            ];
        }

        if (str_contains($uri, 'customer/register')) {
            return [
                'email' => 'smoke.invalid@example.com',
                'password' => '123',
                'firstName' => '',
                'lastName' => '',
            ];
        }

        if (str_contains($uri, 'cart') && str_contains($uri, 'checkout')) {
            return [
                'shipping_address' => '',
                'payment_method' => '',
                'guest_token' => 'smoke-token',
            ];
        }

        if (str_contains($uri, 'cart') && ! str_contains($uri, 'merge')) {
            return [
                'product_id' => self::SAFE_SMOKE_FAKE_ID,
                'quantity' => 1,
                'guest_token' => 'smoke-token',
            ];
        }

        if (str_contains($uri, 'cart/merge')) {
            return [
                'guest_token' => 'smoke-token',
            ];
        }

        return [];
    }
}
