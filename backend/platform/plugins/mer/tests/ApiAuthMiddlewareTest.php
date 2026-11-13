<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/ApiAccessPolicy.php';
require_once __DIR__ . '/../src/Http/Middleware/MerApiAuthMiddleware.php';

use Botble\Mer\Http\Middleware\MerApiAuthMiddleware;
use Illuminate\Config\Repository;
use Illuminate\Container\Container;
use Illuminate\Contracts\Routing\ResponseFactory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Mockery;
use PHPUnit\Framework\Attributes\PreserveGlobalState;
use PHPUnit\Framework\Attributes\RunTestsInSeparateProcesses;
use PHPUnit\Framework\TestCase;

#[RunTestsInSeparateProcesses]
#[PreserveGlobalState(false)]
class ApiAuthMiddlewareTest extends TestCase
{
    protected function setUp(): void
    {
        require __DIR__ . '/fixtures/settings.php';
        $app = new Container();
        Container::setInstance($app);
        $app->instance('config', new Repository());
        $translator = Mockery::mock();
        $translator->shouldReceive('get')->andReturnUsing(fn ($key) => $key);
        $app->instance('translator', $translator);
        $responses = Mockery::mock(ResponseFactory::class);
        $responses->shouldReceive('json')->andReturnUsing(fn ($data, $status = 200) => new JsonResponse($data, $status));
        $app->instance(ResponseFactory::class, $responses);
        $endpoints = Mockery::mock('alias:Botble\Mer\Models\MerApiEndpoint');
        $endpoints->shouldReceive('query', 'where')->andReturnSelf();
        $endpoints->shouldReceive('first')->andReturnNull();
        $endpoints->shouldReceive('get')->andReturn([]);
    }

    protected function tearDown(): void
    {
        Mockery::close();
        Container::setInstance(null);
    }

    private function dispatch(string $path, string $method = 'GET', ?string $token = null): JsonResponse
    {
        $request = Request::create('/api/v2' . $path, $method);
        if ($token) {
            $request->headers->set('Authorization', 'Bearer ' . $token);
        }

        return (new MerApiAuthMiddleware())->handle($request, fn () => new JsonResponse(['reached' => true]));
    }

    public function test_missing_credentials_cannot_access_admin_even_without_active_api_keys(): void
    {
        $response = $this->dispatch('/settings');
        self::assertSame(401, $response->getStatusCode());
        self::assertSame('*', $response->headers->get('Access-Control-Allow-Origin'));
    }

    public function test_fabricated_admin_tokens_are_rejected(): void
    {
        $sanctum = Mockery::mock('alias:Laravel\Sanctum\PersonalAccessToken');
        $sanctum->shouldReceive('findToken')->with('mer_admin_token_forged')->andReturnNull();
        $keys = Mockery::mock('alias:Botble\Mer\Models\MerApiKey');
        $keys->shouldReceive('query', 'where')->andReturnSelf();
        $keys->shouldReceive('first')->andReturnNull();
        self::assertSame(401, $this->dispatch('/settings', 'GET', 'mer_admin_token_forged')->getStatusCode());
    }

    public function test_customers_cannot_read_admin_reports(): void
    {
        $customer = Mockery::mock('alias:Botble\Ecommerce\Models\Customer');
        $token = (object) ['tokenable' => $customer, 'expires_at' => null];
        $sanctum = Mockery::mock('alias:Laravel\Sanctum\PersonalAccessToken');
        $sanctum->shouldReceive('findToken')->andReturn($token);
        self::assertSame(403, $this->dispatch('/ecommerce/reports', 'GET', 'customer-token')->getStatusCode());
    }

    public function test_expired_tokens_cannot_access_protected_endpoints(): void
    {
        $token = (object) ['tokenable' => new \stdClass(), 'expires_at' => now()->subMinute()];
        $sanctum = Mockery::mock('alias:Laravel\Sanctum\PersonalAccessToken');
        $sanctum->shouldReceive('findToken')->andReturn($token);
        self::assertSame(401, $this->dispatch('/settings', 'GET', 'expired-token')->getStatusCode());
    }

    public function test_public_catalog_is_accessible_without_credentials(): void
    {
        self::assertSame(200, $this->dispatch('/ecommerce/products')->getStatusCode());
    }

    public function test_authenticated_customer_identity_is_preserved_on_public_checkout(): void
    {
        $customer = Mockery::mock('alias:Botble\Ecommerce\Models\Customer');
        $customer->shouldReceive('withAccessToken')->andReturnSelf();
        $token = Mockery::mock();
        $token->tokenable = $customer;
        $token->expires_at = null;
        $token->abilities = ['customer', 'orders:create'];
        $token->shouldReceive('forceFill')->once()->andReturnSelf();
        $token->shouldReceive('save')->once()->andReturnTrue();
        $sanctum = Mockery::mock('alias:Laravel\Sanctum\PersonalAccessToken');
        $sanctum->shouldReceive('findToken')->with('customer-checkout')->andReturn($token);
        $request = Request::create('/api/v2/ecommerce/orders', 'POST');
        $request->headers->set('Authorization', 'Bearer customer-checkout');
        $response = (new MerApiAuthMiddleware())->handle($request, function ($request) use ($customer) {
            self::assertSame($customer, $request->user());
            return new JsonResponse(['reached' => true]);
        });
        self::assertSame(200, $response->getStatusCode());
    }

    public function test_cors_selects_one_allowed_origin_and_rejects_unknown_origins(): void
    {
        $GLOBALS['mer_test_settings']['mer_cors_allowed_origins'] = 'https://mercms.shop, https://linhkienanhmap.shop';
        $request = Request::create('/api/v2/products');
        $request->headers->set('Origin', 'https://linhkienanhmap.shop');
        self::assertSame('https://linhkienanhmap.shop', MerApiAuthMiddleware::corsHeaders($request)['Access-Control-Allow-Origin']);
        $request->headers->set('Origin', 'https://untrusted.example');
        self::assertArrayNotHasKey('Access-Control-Allow-Origin', MerApiAuthMiddleware::corsHeaders($request));
    }
}
