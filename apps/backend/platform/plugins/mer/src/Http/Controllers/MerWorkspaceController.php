<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\BaseHelper;
use Botble\Base\Http\Controllers\BaseController;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MerWorkspaceController extends BaseController
{
    public function index(Request $request)
    {
        $targetPath = $this->resolveSpaPath(
            (string) ($request->route()?->getName() ?? ''),
            (string) $request->path()
        );

        return redirect('/mer-admin' . $targetPath);
    }

    protected function resolveSpaPath(string $routeName, string $path): string
    {
        $normalizedRoute = Str::lower(trim($routeName));
        $relativePath = Str::lower($this->normalizeMerRelativePath($path));

        if ($relativePath === '') {
            return '/';
        }

        if ($relativePath === 'home') {
            return '/frontend-pages';
        }

        $firstSegment = Str::before($relativePath, '/');

        return $this->resolveSpaPathFromSegment($firstSegment, $normalizedRoute);
    }

    protected function normalizeMerRelativePath(string $path): string
    {
        $normalizedPath = trim($path, '/');
        $adminPrefix = trim((string) BaseHelper::getAdminPrefix(), '/');

        if ($adminPrefix !== '' && Str::startsWith($normalizedPath, $adminPrefix . '/')) {
            $normalizedPath = (string) Str::after($normalizedPath, $adminPrefix . '/');
        }

        if ($normalizedPath === 'mer') {
            return '';
        }

        if (Str::startsWith($normalizedPath, 'mer/')) {
            return (string) Str::after($normalizedPath, 'mer/');
        }

        return $normalizedPath;
    }

    protected function resolveSpaPathFromSegment(string $firstSegment, string $normalizedRoute): string
    {
        return match ($firstSegment) {
            'customers' => '/customers',
            'products' => '/products',
            'categories', 'product-categories' => '/categories',
            'discounts' => '/discounts',
            'orders', 'order' => '/orders',
            'reviews' => '/reviews',
            'blogs', 'blog-posts', 'blog-categories', 'blog-tags' => '/blogs',
            'media' => '/media',
            'payments', 'payment-methods', 'payment-transactions', 'payment-logs', 'payment-reports', 'payment-settings' => '/payments',
            'affiliate' => '/affiliate',
            'reports' => '/reports',
            'system-access' => '/iam',
            'settings', 'customer-settings', 'workspace' => '/settings',
            'contact', 'contact-settings' => '/contacts',
            default => $this->resolveFallbackSpaPath($normalizedRoute),
        };
    }

    protected function resolveFallbackSpaPath(string $normalizedRoute): string
    {
        if (Str::contains($normalizedRoute, ['customer'])) {
            return '/customers';
        }

        if (Str::contains($normalizedRoute, ['product'])) {
            return '/products';
        }

        if (Str::contains($normalizedRoute, ['category'])) {
            return '/categories';
        }

        if (Str::contains($normalizedRoute, ['order'])) {
            return '/orders';
        }

        if (Str::contains($normalizedRoute, ['review'])) {
            return '/reviews';
        }

        if (Str::contains($normalizedRoute, ['blog'])) {
            return '/blogs';
        }

        if (Str::contains($normalizedRoute, ['discount'])) {
            return '/discounts';
        }

        if (Str::contains($normalizedRoute, ['media'])) {
            return '/media';
        }

        if (Str::contains($normalizedRoute, ['payment'])) {
            return '/payments';
        }

        if (Str::contains($normalizedRoute, ['affiliate'])) {
            return '/affiliate';
        }

        if (Str::contains($normalizedRoute, ['role', 'permission', 'access', 'system-access', 'user'])) {
            return '/iam';
        }

        if (Str::contains($normalizedRoute, ['report'])) {
            return '/reports';
        }

        if (Str::contains($normalizedRoute, ['setting'])) {
            return '/settings';
        }

        if (Str::contains($normalizedRoute, ['contact'])) {
            return '/contacts';
        }

        return '/';
    }
}
