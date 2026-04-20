<?php

namespace Botble\Mer\Support\ApiAudit;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Services\Frontend\BlogsDataService;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class MerApiAuditService
{
    public function __construct(protected BlogsDataService $blogsDataService)
    {
    }

    public function run(string $baseUrl, string $apiKey): array
    {
        $fixtures = $this->resolveFixtures();
        $results = collect($this->buildScenarios($fixtures))
            ->map(fn (array $scenario): array => $this->runScenario($baseUrl, $apiKey, $scenario))
            ->values()
            ->all();

        return [
            'generated_at' => now()->toIso8601String(),
            'base_url' => rtrim($baseUrl, '/'),
            'fixtures' => $fixtures,
            'summary' => [
                'total' => count($results),
                'passed' => collect($results)->where('ok', true)->where('skipped', false)->count(),
                'failed' => collect($results)->where('ok', false)->where('skipped', false)->count(),
                'skipped' => collect($results)->where('skipped', true)->count(),
            ],
            'scenarios' => $results,
        ];
    }

    protected function buildScenarios(array $fixtures): array
    {
        $productId = $fixtures['sample_product']['id'] ?? null;
        $productCategoryId = $fixtures['sample_product']['category_id'] ?? null;
        $eventBlogSlug = $fixtures['sample_event_blog']['slug'] ?? null;
        $eventBlogPublicId = $fixtures['sample_event_blog']['public_api_id'] ?? null;
        $orderCode = $fixtures['sample_payment_order']['order_code'] ?? null;
        $sampleCustomerLogin = $fixtures['sample_customer_login'] ?? null;
        $guestToken = 'audit-' . Str::uuid()->toString();

        return [
            $this->scenario('frontend-pages-index', 'GET', '/api/v1/mer/frontend-pages?page=1&per_page=5', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('frontend-pages-route-map', 'GET', '/api/v1/mer/frontend-pages/route-map?page=1&per_page=5', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('frontend-page-home', 'GET', '/api/v1/mer/frontend-pages/home?with_schema=1', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.page_key', 'data.api_endpoints'],
            ]),
            $this->scenario('frontend-page-not-found', 'GET', '/api/v1/mer/frontend-pages/page-key-khong-ton-tai', 404, [
                'pagination_path' => '',
            ]),
            $this->scenario('home-data', 'GET', '/api/v1/mer/home-data?refresh=true', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.heroSection', 'data.menuFooter'],
            ]),
            $this->scenario('contact-page', 'GET', '/api/v1/mer/contact-page', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.title', 'data.map.latitude', 'data.map.longitude'],
            ]),
            $this->scenario('contact-page-submit-invalid', 'POST', '/api/v1/mer/contact-page', 400, [
                'body' => [
                    'fullName' => 'A',
                    'email' => 'sai-email',
                    'phone' => '123',
                    'title' => '',
                    'content' => '',
                ],
                'pagination_path' => '',
                'required_paths' => ['errors'],
            ]),
            $this->scenario('contact-submissions', 'GET', '/api/v1/mer/contact-submissions?page=1&per_page=2', 401, [
                'pagination_path' => 'data',
                'required_paths' => [],
            ]),
            $this->scenario('blogs-event-list', 'GET', '/api/v1/mer/blogs?category=event&page=1&per_page=2', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('blogs-health-list', 'GET', '/api/v1/mer/blogs?category=health&page=1&per_page=2', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('blogs-not-found', 'GET', '/api/v1/mer/blogs?category=event&slug=slug-khong-ton-tai-999999', 404, [
                'pagination_path' => '',
            ]),
            $this->scenario('product-list', 'GET', '/api/v1/mer/product?page=1&per_page=2', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $productId
                ? $this->scenario('product-detail-existing', 'GET', '/api/v1/mer/product/' . $productId, 200, [
                    'pagination_path' => 'data',
                    'required_paths' => ['data.id'],
                ])
                : $this->skipScenario('product-detail-existing', 'Khong tim thay san pham mau trong database'),
            $this->scenario('product-detail-not-found', 'GET', '/api/v1/mer/product/999999999', 404, [
                'pagination_path' => '',
            ]),
            $this->scenario('categories', 'GET', '/api/v1/mer/categories?page=1&per_page=5', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('payment-methods', 'GET', '/api/v1/mer/payment-methods?page=1&per_page=5', 200, [
                'pagination_path' => 'data',
                'required_paths' => ['data.items'],
            ]),
            $this->scenario('payment-transactions', 'GET', '/api/v1/mer/payment-transactions?page=1&per_page=5', 401, [
                'pagination_path' => 'data',
                'required_paths' => [],
            ]),
            $this->scenario('cart-get-guest', 'GET', '/api/v1/mer/cart?guest_token=' . $guestToken, 200, [
                'pagination_path' => '',
                'required_paths' => ['data.items'],
            ]),
            $sampleCustomerLogin
                ? $this->scenario('customer-login', 'POST', '/api/v1/mer/customer/login', 200, [
                    'body' => [
                        'email' => $sampleCustomerLogin['email'],
                        'password' => $sampleCustomerLogin['password'],
                        'guest_token' => $guestToken,
                    ],
                    'pagination_path' => '',
                    'required_paths' => ['data.token', 'data.customer'],
                ])
                : $this->skipScenario('customer-login', 'Khong tim thay customer co mat khau 123456 de login test'),
            $orderCode
                ? $this->scenario('payment-info-by-order-code', 'GET', '/api/v1/mer/orders/' . $orderCode . '/payment-info', 200, [
                    'pagination_path' => '',
                    'required_paths' => ['data.order_id'],
                ])
                : $this->skipScenario('payment-info-by-order-code', 'Khong tim thay order sample trong database'),
            $productCategoryId
                ? $this->scenario('product-list-by-category', 'GET', '/api/v1/mer/product?page=1&per_page=4&category_id=' . $productCategoryId, 200, [
                    'pagination_path' => 'data',
                    'required_paths' => ['data.items'],
                ])
                : $this->skipScenario('product-list-by-category', 'Khong tim thay category san pham mau trong database'),
            $eventBlogSlug
                ? $this->scenario('blog-detail-existing', 'GET', '/api/v1/mer/blogs?category=event&slug=' . $eventBlogSlug, 200, [
                    'pagination_path' => 'data',
                    'required_paths' => ['data.items'],
                ])
                : $this->skipScenario('blog-detail-existing', 'Khong tim thay bai viet event mau trong database'),
            $eventBlogPublicId
                ? $this->scenario('blog-related-existing', 'GET', '/api/v1/mer/blogs?category=event&related_to=' . $eventBlogPublicId . '&per_page=3', 200, [
                    'pagination_path' => 'data',
                    'required_paths' => ['data.items'],
                ])
                : $this->skipScenario('blog-related-existing', 'Khong tim thay public id blog event mau trong database'),
        ];
    }

    protected function resolveFixtures(): array
    {
        $settings = $this->blogsDataService->getSettings();
        $eventCategorySlug = (string) ($settings['eventCategorySlug'] ?? 'event');
        $healthCategorySlug = (string) ($settings['healthCategorySlug'] ?? 'health');

        $sampleProduct = MerProduct::query()
            ->orderBy('id')
            ->first(['id', 'slug', 'category_id']);

        $sampleOrderCode = \DB::table('mer_orders')
            ->orderBy('id')
            ->value('order_code');
        $samplePaymentOrderCode = \DB::table('mer_payment_transactions')
            ->orderBy('id')
            ->value('order_code');

        $customers = MerCustomer::query()
            ->whereNull('deleted_at')
            ->orderBy('id')
            ->get(['email', 'password']);

        $loginCustomer = $customers->first(fn (MerCustomer $customer): bool => Hash::check('123456', (string) $customer->password));

        return [
            'event_category_slug' => $eventCategorySlug,
            'health_category_slug' => $healthCategorySlug,
            'sample_order' => $sampleOrderCode ? ['order_code' => (string) $sampleOrderCode] : null,
            'sample_payment_order' => $samplePaymentOrderCode ? ['order_code' => (string) $samplePaymentOrderCode] : null,
            'sample_customer_login' => $loginCustomer ? [
                'email' => (string) $loginCustomer->email,
                'password' => '123456',
            ] : null,
            'sample_product' => $sampleProduct ? [
                'id' => (int) $sampleProduct->id,
                'slug' => (string) ($sampleProduct->slug ?? ''),
                'category_id' => $sampleProduct->category_id ? (int) $sampleProduct->category_id : null,
            ] : null,
            'sample_event_blog' => $this->resolveSampleBlogFixture('event'),
            'sample_health_blog' => $this->resolveSampleBlogFixture('health'),
        ];
    }

    protected function resolveSampleBlogFixture(string $categoryAlias): ?array
    {
        $data = $this->blogsDataService->getBlogs([
            'category' => $categoryAlias,
            'page' => 1,
            'per_page' => 1,
            'q' => '',
            'featured' => null,
            'id' => '',
            'slug' => '',
            'related_to' => '',
            'recent' => false,
        ]);

        $post = Arr::first($data['items'] ?? []);

        if (! $post) {
            return null;
        }

        $publicApiId = (string) ($post['id'] ?? '');
        $publicId = null;

        if (preg_match('/^blog_(\d+)$/', $publicApiId, $matches)) {
            $publicId = (int) $matches[1];
        }

        return [
            'slug' => (string) ($post['slug'] ?? ''),
            'public_id' => $publicId,
            'public_api_id' => $publicApiId,
        ];
    }

    protected function runScenario(string $baseUrl, string $apiKey, array $scenario): array
    {
        if (($scenario['skipped'] ?? false) === true) {
            return [
                'name' => $scenario['name'],
                'method' => $scenario['method'],
                'url' => rtrim($baseUrl, '/') . ($scenario['path'] ?? ''),
                'expected_status' => $scenario['expected_status'],
                'actual_status' => null,
                'ok' => true,
                'skipped' => true,
                'skip_reason' => $scenario['skip_reason'],
                'checks' => [],
            ];
        }

        $url = rtrim($baseUrl, '/') . $scenario['path'];
        $request = Http::timeout(20)
            ->acceptJson()
            ->withoutVerifying();

        $apiKey = trim($apiKey);

        if ($apiKey !== '') {
            $request = $request->withHeaders([
                'X-API-KEY' => $apiKey,
            ]);
        }

        $response = $request->send($scenario['method'], $url, [
            'json' => $scenario['body'] ?? [],
        ]);

        return $this->buildScenarioResult($scenario, $url, $response);
    }

    protected function buildScenarioResult(array $scenario, string $url, Response $response): array
    {
        $json = $response->json();
        $checks = [];
        $expectedStatus = (int) $scenario['expected_status'];
        $isErrorScenario = $expectedStatus >= 400;

        $checks['status_code'] = $response->status() === $expectedStatus;
        $checks['json_body'] = $isErrorScenario ? true : is_array($json);
        $checks['pagination'] = $isErrorScenario
            ? true
            : $this->hasPagination($json, (string) ($scenario['pagination_path'] ?? ''));
        $checks['required_paths'] = is_array($json)
            ? collect($scenario['required_paths'] ?? [])
                ->every(fn (string $path): bool => Arr::has($json, $path))
            : $isErrorScenario;

        if (! empty($scenario['message_contains'])) {
            $checks['message_contains'] = is_array($json)
                ? str_contains(
                    mb_strtolower((string) ($json['message'] ?? $json['errorMessage'] ?? '')),
                    mb_strtolower((string) $scenario['message_contains'])
                )
                : $isErrorScenario;
        }

        return [
            'name' => $scenario['name'],
            'method' => $scenario['method'],
            'url' => $url,
            'expected_status' => (int) $scenario['expected_status'],
            'actual_status' => $response->status(),
            'ok' => collect($checks)->every(fn (bool $ok): bool => $ok),
            'skipped' => false,
            'checks' => $checks,
            'response_excerpt' => $this->excerpt($json),
        ];
    }

    protected function hasPagination(mixed $payload, string $path): bool
    {
        if (! is_array($payload)) {
            return false;
        }

        $target = $path !== '' ? Arr::get($payload, $path) : $payload;

        if (! is_array($target)) {
            return false;
        }

        return collect(['page', 'per_page', 'total', 'last_page'])
            ->every(fn (string $key): bool => array_key_exists($key, $target));
    }

    protected function excerpt(mixed $payload): array|string|null
    {
        if (! is_array($payload)) {
            return $payload;
        }

        return Arr::only($payload, ['success', 'error', 'message', 'errorMessage', 'data', 'page', 'per_page', 'total', 'last_page', 'errors']);
    }

    protected function scenario(string $name, string $method, string $path, int $expectedStatus, array $extra = []): array
    {
        return array_merge([
            'name' => $name,
            'method' => strtoupper($method),
            'path' => $path,
            'expected_status' => $expectedStatus,
            'pagination_path' => 'data',
            'required_paths' => [],
            'skipped' => false,
        ], $extra);
    }

    protected function skipScenario(string $name, string $reason): array
    {
        return [
            'name' => $name,
            'method' => 'GET',
            'path' => '',
            'expected_status' => 0,
            'skipped' => true,
            'skip_reason' => $reason,
        ];
    }
}
