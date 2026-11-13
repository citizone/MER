<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerApiEndpoint;
use Botble\Mer\Models\MerApiKey;
use Botble\Mer\Services\ApiAccessPolicy;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class MerApiAuthMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        return $this->addCorsHeaders($this->authenticate($request, $next), $request);
    }

    private function authenticate(Request $request, Closure $next): Response
    {
        // 1. Kiểm tra công tắc Bật/Tắt toàn cục của MER API & Botble API
        $merApiEnabled = (bool) setting('mer_api_v2_enabled', 1);
        $botbleApiEnabled = (bool) setting('api_enabled', false);

        if (! $merApiEnabled || ! $botbleApiEnabled) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.api_disabled'),
                'data' => null,
            ], Response::HTTP_SERVICE_UNAVAILABLE);
        }

        // 2. Chuẩn hóa đường dẫn tương đối (bỏ prefix api/v2)
        $fullPath = '/' . ltrim($request->path(), '/');
        $relativePath = preg_replace('#^/?api/v2#', '', $fullPath);
        $relativePath = '/' . ltrim($relativePath, '/');
        $method = strtoupper($request->method());

        // 3. Tra cứu endpoint trong CSDL để kiểm tra trạng thái Bật/Tắt & Phân quyền
        $endpoint = MerApiEndpoint::query()
            ->where('method', $method)
            ->where('path', $relativePath)
            ->first();

        // Hỗ trợ so khớp endpoint có tham số kiểu {id}, {slug}, {locale}... an toàn không gây lỗi MySQL REGEXP 3692
        if (! $endpoint) {
            $parameterizedEndpoints = MerApiEndpoint::query()
                ->where('method', $method)
                ->where('path', 'like', '%{%}%')
                ->get();

            foreach ($parameterizedEndpoints as $candidate) {
                $quoted = preg_quote($candidate->path, '#');
                $pattern = '#^' . preg_replace('/\\\{[a-zA-Z0-9_]+\\\}/', '[^/]+', $quoted) . '$#';
                if (preg_match($pattern, $relativePath)) {
                    $endpoint = $candidate;
                    break;
                }
            }
        }

        // Nếu endpoint tồn tại trong cấu hình và bị TẮT
        if ($endpoint && ! $endpoint->is_active) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.api_endpoint_disabled'),
                'endpoint' => "[{$method}] {$relativePath}",
            ], Response::HTTP_FORBIDDEN);
        }

        $requiredPermission = $endpoint?->permission ?: ApiAccessPolicy::permission($method);
        if (in_array($requiredPermission, ['read', 'public'], true)) {
            $requiredPermission = ApiAccessPolicy::permission($method);
        }

        $isPublic = ApiAccessPolicy::isPublic($method, $relativePath);
        if ($isPublic && str_starts_with($relativePath, '/auth/')) {
            return $next($request);
        }

        // 4. Kiểm tra MER API Key hoặc Laravel Sanctum Token
        $providedKey = (string) $request->header('X-API-KEY', '');

        if (empty($providedKey)) {
            $authHeader = (string) $request->header('Authorization', '');
            if (preg_match('/^Bearer\s+(.*?)$/i', $authHeader, $matches)) {
                $providedKey = trim($matches[1]);
            }
        }

        if (empty($providedKey)) {
            $providedKey = (string) $request->query('api_key', '');
        }

        if ($isPublic && $providedKey === '') {
            return $next($request);
        }

        // Nếu người dùng gửi Sanctum Token hợp lệ, xác thực danh tính
        if (! empty($providedKey) && class_exists(\Laravel\Sanctum\PersonalAccessToken::class)) {
            $sanctumToken = \Laravel\Sanctum\PersonalAccessToken::findToken($providedKey);
            if ($sanctumToken && $sanctumToken->tokenable) {
                $expiration = config('sanctum.expiration');
                if (($sanctumToken->expires_at && $sanctumToken->expires_at->isPast())
                    || ($expiration && $sanctumToken->created_at->lte(now()->subMinutes($expiration)))) {
                    return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.unauthenticated_token')], 401);
                }

                $user = $sanctumToken->tokenable;
                $customerAbility = ApiAccessPolicy::customerAbility($method, $relativePath);
                $isCustomer = $user instanceof \Botble\Ecommerce\Models\Customer;
                $isAdmin = $user instanceof \Botble\ACL\Models\User;
                $allowed = $isPublic || ($isCustomer
                    ? ($customerAbility !== null && $sanctumToken->can($customerAbility))
                    : ($isAdmin
                        && $user->hasPermission(ApiAccessPolicy::adminPermission($method, $relativePath))
                        && $this->isPermissionAllowed((array) $sanctumToken->abilities, $requiredPermission, $endpoint, $relativePath)));

                if (! $allowed) {
                    return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.api_key_insufficient_permission', ['permission' => $requiredPermission])], 403);
                }

                $request->setUserResolver(fn () => $user->withAccessToken($sanctumToken));
                $request->attributes->set('mer_api_catalog_manager', $isAdmin && $user->hasPermission(ApiAccessPolicy::adminPermission('GET', $relativePath)) && $this->isPermissionAllowed((array) $sanctumToken->abilities, 'read', $endpoint, $relativePath));
                $sanctumToken->forceFill(['last_used_at' => now()])->save();

                return $next($request);
            }
        }

        // Protected endpoints always require a valid token or active API key.
        if (empty($providedKey)) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.api_key_missing'),
                'hint' => trans('plugins/mer::mer.api_key_hint_message'),
            ], Response::HTTP_UNAUTHORIZED);
        }

        $merKey = MerApiKey::query()
            ->where('key', $providedKey)
            ->where('status', 'active')
            ->first();

        if (! $merKey) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.api_key_invalid'),
            ], Response::HTTP_UNAUTHORIZED);
        }

        // 5. Kiểm tra Phân quyền (Permission Scopes)
        $keyPermissions = (array) ($merKey->permissions ?: []);

        if (! $isPublic && ! $this->isPermissionAllowed($keyPermissions, $requiredPermission, $endpoint, $relativePath)) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.api_key_insufficient_permission', ['permission' => $requiredPermission]),
                'endpoint' => "[{$method}] {$relativePath}",
                'your_permissions' => $keyPermissions,
            ], Response::HTTP_FORBIDDEN);
        }

        // Ghi nhận thời gian sử dụng gần nhất
        $merKey->update(['last_used_at' => now()]);
        $request->attributes->set('mer_api_key', $merKey);
        $request->attributes->set('mer_api_catalog_manager', $this->isPermissionAllowed($keyPermissions, 'read', $endpoint, $relativePath));

        return $next($request);
    }

    /**
     * Kiểm tra quyền truy cập thông minh hỗ trợ cả Wildcard, Scopes Domain (ecommerce:read, ...) và Global Roles
     */
    protected function isPermissionAllowed(array $keyPermissions, string $requiredPermission, ?MerApiEndpoint $endpoint, string $relativePath): bool
    {
        // 1. Toàn quyền (Superadmin / Wildcard / Full Access)
        if (
            in_array('*', $keyPermissions, true) ||
            in_array('admin', $keyPermissions, true) ||
            in_array('full', $keyPermissions, true)
        ) {
            return true;
        }

        // 2. Quyền đơn giản toàn cục (Global basic permissions)
        if ($requiredPermission === 'read') {
            if (
                in_array('read', $keyPermissions, true) ||
                in_array('viewer', $keyPermissions, true) ||
                in_array('write', $keyPermissions, true) ||
                in_array('manager', $keyPermissions, true)
            ) {
                return true;
            }
        } elseif ($requiredPermission === 'write') {
            if (
                in_array('write', $keyPermissions, true) ||
                in_array('manager', $keyPermissions, true)
            ) {
                return true;
            }
        } elseif ($requiredPermission === 'delete') {
            if (
                in_array('delete', $keyPermissions, true) ||
                in_array('write', $keyPermissions, true) ||
                in_array('manager', $keyPermissions, true)
            ) {
                return true;
            }
        }

        // 3. Phân loại domain nghiệp vụ của endpoint
        $domain = $this->resolveDomain($endpoint, $relativePath);

        // 4. So khớp theo Scope Domain
        // 4a. Domain wildcard (vd: ecommerce:*, settings:*, logs:*)
        if (in_array("{$domain}:*", $keyPermissions, true)) {
            return true;
        }

        // 4b. Phân quyền Ecommerce
        $isEcommerceDomain = in_array($domain, [
            'ecommerce', 'products', 'categories', 'brands', 'orders',
            'discounts', 'flash-sales', 'flashsales', 'reviews', 'customers',
            'shipments', 'product-tags', 'product-collections', 'product-attributes',
            'marketplace', 'affiliate', 'payments', 'scrapers',
        ], true);

        if ($isEcommerceDomain) {
            if (in_array('ecommerce:*', $keyPermissions, true)) {
                return true;
            }
            if ($requiredPermission === 'read') {
                if (
                    in_array('ecommerce:read', $keyPermissions, true) ||
                    in_array('ecommerce:write', $keyPermissions, true)
                ) {
                    return true;
                }
            } elseif (in_array($requiredPermission, ['write', 'delete'], true)) {
                if (in_array('ecommerce:write', $keyPermissions, true)) {
                    return true;
                }
            }
        }

        // 4c. Phân quyền Dashboard
        if ($domain === 'dashboard') {
            if ($requiredPermission === 'read') {
                if (
                    in_array('dashboard:read', $keyPermissions, true) ||
                    in_array('dashboard:manage', $keyPermissions, true) ||
                    in_array('ecommerce:read', $keyPermissions, true)
                ) {
                    return true;
                }
            }
        }

        // 4d. Phân quyền Settings
        if ($domain === 'settings') {
            if ($requiredPermission === 'read') {
                if (
                    in_array('settings:read', $keyPermissions, true) ||
                    in_array('settings:manage', $keyPermissions, true)
                ) {
                    return true;
                }
            } elseif (in_array($requiredPermission, ['write', 'admin', 'delete'], true)) {
                if (in_array('settings:manage', $keyPermissions, true)) {
                    return true;
                }
            }
        }

        // 4e. Phân quyền Logs
        if ($domain === 'logs') {
            if ($requiredPermission === 'read') {
                if (
                    in_array('logs:read', $keyPermissions, true) ||
                    in_array('logs:manage', $keyPermissions, true)
                ) {
                    return true;
                }
            } elseif (in_array($requiredPermission, ['write', 'admin', 'delete'], true)) {
                if (in_array('logs:manage', $keyPermissions, true)) {
                    return true;
                }
            }
        }

        // 4f. Phân quyền Permissions (quản lý API Keys)
        if ($domain === 'permissions') {
            if (in_array('permissions:manage', $keyPermissions, true)) {
                return true;
            }
        }

        // 4g. So khớp domain cụ thể (vd: scrapers:read, affiliate:read,...)
        if ($requiredPermission === 'read') {
            if (
                in_array("{$domain}:read", $keyPermissions, true) ||
                in_array("{$domain}:write", $keyPermissions, true) ||
                in_array("{$domain}:manage", $keyPermissions, true)
            ) {
                return true;
            }
        } elseif (in_array($requiredPermission, ['write', 'delete'], true)) {
            if (
                in_array("{$domain}:write", $keyPermissions, true) ||
                in_array("{$domain}:manage", $keyPermissions, true)
            ) {
                return true;
            }
        } elseif ($requiredPermission === 'admin') {
            if (in_array("{$domain}:manage", $keyPermissions, true)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Xác định domain nghiệp vụ từ endpoint hoặc URL path
     */
    protected function resolveDomain(?MerApiEndpoint $endpoint, string $relativePath): string
    {
        $group = strtolower(trim($endpoint ? $endpoint->group : ''));

        if (in_array($group, [
            'products', 'categories', 'brands', 'orders', 'discounts',
            'flashsales', 'flash-sales', 'reviews', 'customers', 'shipments',
            'collections', 'attributes', 'tags',
        ], true)) {
            return 'ecommerce';
        }

        if ($group === 'dashboard') {
            return 'dashboard';
        }

        if (in_array($group, ['settings', 'config'], true)) {
            return 'settings';
        }

        if (in_array($group, ['logs', 'requestlogs', 'request logs', 'auditlogs'], true)) {
            return 'logs';
        }

        if (in_array($group, ['permissions', 'api-keys', 'apikeys'], true)) {
            return 'permissions';
        }

        // Nhóm từ URL path (segment đầu tiên)
        $segments = explode('/', trim($relativePath, '/'));
        $firstSegment = strtolower($segments[0] ?? '');

        if (in_array($firstSegment, [
            'products', 'categories', 'brands', 'orders', 'discounts',
            'flash-sales', 'reviews', 'customers', 'shipments',
            'product-tags', 'product-collections', 'product-attributes',
            'stores', 'marketplace', 'affiliate', 'payments',
        ], true)) {
            return 'ecommerce';
        }

        if ($firstSegment === 'dashboard') {
            return 'dashboard';
        }

        if (in_array($firstSegment, ['settings', 'config'], true)) {
            return 'settings';
        }

        if (in_array($firstSegment, ['logs', 'request-logs', 'audit-logs'], true)) {
            return 'logs';
        }

        if (in_array($firstSegment, ['permissions', 'api-keys'], true)) {
            return 'permissions';
        }

        return $group ?: ($firstSegment ?: 'general');
    }

    public static function corsHeaders(Request $request): array
    {
        $origins = array_filter(array_map('trim', explode(',', (string) setting('mer_cors_allowed_origins', '*'))));
        $origin = (string) $request->header('Origin', '');
        $headers = [
            'Access-Control-Allow-Methods' => (string) setting('mer_cors_allowed_methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS'),
            'Access-Control-Allow-Headers' => 'Content-Type, Accept, X-API-KEY, Authorization',
            'Vary' => 'Origin',
        ];
        if (in_array('*', $origins, true)) {
            $headers['Access-Control-Allow-Origin'] = '*';
        } elseif ($origin !== '' && in_array($origin, $origins, true)) {
            $headers['Access-Control-Allow-Origin'] = $origin;
        }

        return $headers;
    }

    private function addCorsHeaders(Response $response, Request $request): Response
    {
        $headers = self::corsHeaders($request);
        unset($headers['Vary']);
        $response->headers->add($headers);
        $response->setVary('Origin', false);

        return $response;
    }
}
