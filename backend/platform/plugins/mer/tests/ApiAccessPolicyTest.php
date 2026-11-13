<?php

namespace Botble\Mer\Tests;

require_once __DIR__ . '/../src/Services/ApiAccessPolicy.php';

use Botble\Mer\Services\ApiAccessPolicy;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

class ApiAccessPolicyTest extends TestCase
{
    #[DataProvider('publicEndpoints')]
    public function test_public_catalog_and_auth_remain_accessible(string $method, string $path): void
    {
        self::assertTrue(ApiAccessPolicy::isPublic($method, $path));
    }

    public static function publicEndpoints(): array
    {
        return [
            ['GET', '/ecommerce/products'], ['GET', '/ecommerce/products/laptop'],
            ['GET', '/categories/12'], ['GET', '/translations/vi'],
            ['GET', '/translations/locales'], ['GET', '/locations/states/1'],
            ['GET', '/tintuc/posts'], ['POST', '/auth/login'],
            ['POST', '/auth/social/google'], ['POST', '/ecommerce/orders'],
        ];
    }

    #[DataProvider('privateEndpoints')]
    public function test_sensitive_resources_are_never_public_by_prefix(string $method, string $path): void
    {
        self::assertFalse(ApiAccessPolicy::isPublic($method, $path));
    }

    public static function privateEndpoints(): array
    {
        return [
            ['GET', '/ecommerce/orders'], ['GET', '/ecommerce/orders/1'],
            ['GET', '/ecommerce/reports'], ['GET', '/ecommerce/license-codes'],
            ['GET', '/tintuc/users'], ['GET', '/tintuc/settings'],
            ['GET', '/tintuc/contacts'], ['GET', '/ecommerce/products-private'],
            ['GET', '/products-export'], ['GET', '/tracking/admin-settings'],
            ['POST', '/translations/vi'], ['DELETE', '/translations/vi'],
            ['PUT', '/ecommerce/orders/1/status'], ['GET', '/auth/me'],
            ['POST', '/orders'],
            ['POST', '/auth/logout'], ['POST', '/auth/social/unknown'],
        ];
    }

    public function test_customer_scopes_do_not_grant_admin_access(): void
    {
        self::assertSame('orders:read', ApiAccessPolicy::customerAbility('GET', '/ecommerce/orders/10'));
        self::assertSame('customer', ApiAccessPolicy::customerAbility('GET', '/auth/me'));
        self::assertNull(ApiAccessPolicy::customerAbility('GET', '/orders'));
        self::assertNull(ApiAccessPolicy::customerAbility('PUT', '/ecommerce/orders/10/status'));
        self::assertNull(ApiAccessPolicy::customerAbility('GET', '/settings'));
        self::assertSame('write', ApiAccessPolicy::permission('POST'));
        self::assertSame('delete', ApiAccessPolicy::permission('DELETE'));
        self::assertSame('orders.edit', ApiAccessPolicy::adminPermission('PUT', '/ecommerce/orders/10/status'));
        self::assertSame('products.create', ApiAccessPolicy::adminPermission('POST', '/products'));
        self::assertSame('mer.settings', ApiAccessPolicy::adminPermission('POST', '/translations/en'));
        self::assertSame('mer.permissions', ApiAccessPolicy::adminPermission('GET', '/permissions'));
    }
}
