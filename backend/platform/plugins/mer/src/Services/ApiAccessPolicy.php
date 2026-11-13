<?php

namespace Botble\Mer\Services;

class ApiAccessPolicy
{
    public static function isPublic(string $method, string $path): bool
    {
        if ($method === 'POST') {
            return in_array($path, [
                '/auth/login', '/auth/register', '/auth/social/callback',
                '/contacts', '/newsletters', '/comments', '/ecommerce/orders',
            ], true) || preg_match('#^/auth/social/(google|facebook|apple|x|twitter)$#D', $path) === 1
                || preg_match('#^/payments/webhooks/(paypal|stripe)$#D', $path) === 1;
        }

        if ($method !== 'GET') {
            return false;
        }

        if (in_array($path, ['/', '/openapi', '/store-info', '/tracking/settings'], true)) {
            return true;
        }

        // Match complete resource segments, never an entire business namespace.
        return preg_match('#^/(products|categories|collections|flash-sales|faqs|posts|sliders|brands|reviews|pages|menus|ads|post-categories|product-tags|testimonials|galleries)(/[^/]+)?$#D', $path) === 1
            || preg_match('#^/ecommerce/(products|product-categories|product-attributes|promotions|store-locators|tags)(/[^/]+)?$#D', $path) === 1
            || preg_match('#^/tintuc/(posts|categories|tags|pages)(/[^/]+)?$#D', $path) === 1
            || preg_match('#^/(locations|translations)(/[^/]+){1,2}$#D', $path) === 1
            || in_array($path, ['/currencies', '/shipping-methods'], true);
    }

    public static function customerAbility(string $method, string $path): ?string
    {
        if (($method === 'GET' && $path === '/auth/me') || ($method === 'POST' && $path === '/auth/logout')) {
            return 'customer';
        }

        if ($method === 'GET' && preg_match('#^/ecommerce/orders(/[^/]+)?$#D', $path)) {
            return 'orders:read';
        }

        return null;
    }

    public static function permission(string $method): string
    {
        return match ($method) {
            'GET', 'HEAD' => 'read',
            'DELETE' => 'delete',
            default => 'write',
        };
    }

    public static function adminPermission(string $method, string $path): string
    {
        $segments = explode('/', trim($path, '/'));

        // Admin feature facade (/api/v2/mer/...): map each feature to its own flag.
        if (($segments[0] ?? '') === 'mer') {
            return match ($segments[1] ?? '') {
                'dashboard', 'analytics', 'alerts' => 'mer.dashboard',
                'import', 'fast-import' => 'mer.import',
                'orders' => in_array($method, ['GET', 'HEAD'], true) ? 'orders.index' : 'orders.edit',
                'scrapers' => 'mer.scraper',
                'cron' => 'mer.cron',
                'endpoints', 'api-endpoints' => 'mer.apis',
                'logs', 'api-logs' => 'mer.logs',
                'api-keys' => 'mer.permissions',
                default => 'mer.index',
            };
        }

        if (($segments[0] ?? '') === 'ecommerce' && in_array($segments[1] ?? '', ['attribute-sets', 'attribute-values'], true)) {
            return 'mer.index';
        }

        $resource = $segments[0] === 'ecommerce' ? ($segments[1] ?? '') : $segments[0];
        if ($resource === 'auth') {
            return 'mer.index';
        }
        $prefix = match ($resource) {
            'products', 'orders', 'customers', 'brands', 'reviews', 'posts' => $resource,
            'categories', 'product-categories' => 'product-categories',
            'product-tags' => 'product-tag',
            'collections' => 'product-collections',
            'flash-sales' => 'flash-sale',
            'taxes' => 'tax',
            default => null,
        };
        if ($prefix) {
            $action = match ($method) {
                'GET', 'HEAD' => 'index',
                'DELETE' => 'destroy',
                'POST' => count($segments) <= ($segments[0] === 'ecommerce' ? 2 : 1) ? 'create' : 'edit',
                default => 'edit',
            };

            return "$prefix.$action";
        }

        return match ($resource) {
            'settings', 'translations', 'seo', 'tracking', 'analytics', 'backups' => 'mer.settings',
            'permissions' => 'mer.permissions',
            'logs', 'audit-logs', 'request-logs', 'project-logs' => 'mer.logs',
            'crons' => 'mer.cron',
            'dashboard' => 'mer.dashboard',
            default => 'mer.apis',
        };
    }
}
