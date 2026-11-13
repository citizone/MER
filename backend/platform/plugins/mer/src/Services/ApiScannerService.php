<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerApiEndpoint;
use Illuminate\Support\Facades\Route;

class ApiScannerService
{
    /**
     * Quét toàn bộ Laravel Route Collection và cập nhật endpoints mới vào cơ sở dữ liệu
     */
    public function scanRoutes(): int
    {
        MerApiEndpoint::ensureTableAndDefaults();

        $routes = Route::getRoutes();
        $addedCount = 0;

        foreach ($routes as $route) {
            $uri = $route->uri();

            // Quét các routes API
            if (! str_starts_with($uri, 'api/') && ! str_contains($uri, 'api/v2')) {
                continue;
            }

            $methods = array_diff($route->methods(), ['HEAD', 'OPTIONS']);
            if (empty($methods)) {
                continue;
            }

            $primaryMethod = reset($methods);
            $path = '/' . ltrim($uri, '/');
            if (str_starts_with($path, '/api/v2')) {
                $relativePath = substr($path, 7);
                $relativePath = '/' . ltrim($relativePath, '/');
            } else {
                $relativePath = $path;
            }

            // Tự động phân loại Group
            $group = $this->detectGroup($uri, $route->getActionName());
            $routeName = $route->getName() ?: basename($relativePath);
            $cleanName = ucwords(str_replace(['.', '_', '-'], ' ', $routeName));

            $existing = MerApiEndpoint::query()
                ->where('method', $primaryMethod)
                ->where('path', $relativePath)
                ->first();

            if (! $existing) {
                MerApiEndpoint::create([
                    'name' => $cleanName ?: 'API Endpoint',
                    'group' => $group,
                    'method' => $primaryMethod,
                    'path' => $relativePath,
                    'description' => trans('plugins/mer::mer.scanned_endpoint_desc', ['method' => $primaryMethod, 'uri' => $uri]),
                    'permission' => str_contains($primaryMethod, 'GET') ? 'read' : 'write',
                    'is_active' => true,
                    'rate_limit' => 60,
                ]);
                $addedCount++;
            }
        }

        return $addedCount;
    }

    /**
     * Tự động xác định Group dựa trên URI và Action
     */
    protected function detectGroup(string $uri, string $actionName): string
    {
        $patterns = [
            'product-tags' => 'Product Tags',
            'collections' => 'Collections',
            'categories' => 'Categories',
            'products' => 'Products',
            'orders' => 'Orders',
            'invoices' => 'Invoices',
            'customers' => 'Customers',
            'brands' => 'Brands',
            'reviews' => 'Reviews',
            'flash-sales' => 'Flash Sales',
            'discounts' => 'Discounts',
            'shipping' => 'Shipping',
            'taxes' => 'Taxes',
            'currencies' => 'Currencies',
            'reports' => 'Reports',
            'posts' => 'Blog',
            'tags' => 'Blog',
            'contacts' => 'Contacts',
            'scrapers' => 'Scrapers',
            'crons' => 'Crons',
            'sliders' => 'Media',
            'ads' => 'Media',
            'locations' => 'Locations',
            'logs' => 'Logs',
            'settings' => 'Settings',
            'permissions' => 'Settings',
        ];

        foreach ($patterns as $keyword => $grp) {
            if (str_contains($uri, $keyword)) {
                return $grp;
            }
        }

        if (str_contains($actionName, 'Ecommerce')) {
            return 'Ecommerce';
        }
        if (str_contains($actionName, 'Blog')) {
            return 'Blog';
        }

        return 'General';
    }

    /**
     * Tạo dữ liệu xuất định dạng Postman Collection v2.1
     */
    public function exportPostman($endpoints): array
    {
        $postman = [
            'info' => [
                'name' => 'MER RESTful API Collection v2',
                'schema' => 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
                'description' => trans('plugins/mer::mer.postman_collection_desc'),
            ],
            'item' => [],
        ];

        foreach ($endpoints as $ep) {
            $postman['item'][] = [
                'name' => "[{$ep->method}] {$ep->name}",
                'request' => [
                    'method' => $ep->method,
                    'header' => [
                        ['key' => 'X-API-KEY', 'value' => '{{MER_API_KEY}}', 'type' => 'text'],
                        ['key' => 'Accept', 'value' => 'application/json', 'type' => 'text'],
                    ],
                    'url' => [
                        'raw' => '{{BASE_URL}}/api/v2' . $ep->path,
                        'host' => ['{{BASE_URL}}'],
                        'path' => array_merge(['api', 'v2'], array_filter(explode('/', $ep->path))),
                    ],
                    'description' => $ep->description,
                ],
            ];
        }

        return $postman;
    }

    /**
     * Nhập danh sách endpoints từ JSON content
     */
    public function importJson(string $content): int
    {
        $data = json_decode($content, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new \InvalidArgumentException(trans('plugins/mer::mer.invalid_json_format', ['error' => json_last_error_msg()]));
        }

        $items = $data['endpoints'] ?? ($data['item'] ?? (is_array($data) ? $data : []));
        $count = 0;

        foreach ($items as $item) {
            if (isset($item['path']) && isset($item['method'])) {
                MerApiEndpoint::query()->updateOrCreate(
                    ['method' => strtoupper($item['method']), 'path' => '/' . ltrim($item['path'], '/')],
                    [
                        'name' => $item['name'] ?? $item['path'],
                        'group' => $item['group'] ?? 'Imported',
                        'description' => $item['description'] ?? '',
                        'permission' => $item['permission'] ?? 'read',
                        'parameters' => $item['parameters'] ?? [],
                        'response_sample' => $item['response_sample'] ?? [],
                        'is_active' => $item['is_active'] ?? true,
                        'rate_limit' => $item['rate_limit'] ?? 60,
                    ]
                );
                $count++;
            }
        }

        return $count;
    }
}
