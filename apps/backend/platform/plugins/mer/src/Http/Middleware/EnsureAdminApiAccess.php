<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAdminApiAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $authenticatedUser = $request->user();

        if (! $this->hasAccessToken($authenticatedUser)) {
            return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
        }

        if ($this->isPublicReadEndpoint($request)) {
            return $next($request);
        }

        if ($this->isMerAdminCustomer($authenticatedUser)) {
            return $next($request);
        }

        return $this->errorResponse('Admin privileges are required', 403, 'ADMIN_ACCESS_REQUIRED');
    }

    protected function hasAccessToken(mixed $user): bool
    {
        return $user instanceof MerCustomer
            && method_exists($user, 'currentAccessToken')
            && $user->currentAccessToken();
    }

    protected function isMerAdminCustomer(mixed $user): bool
    {
        if (! $user instanceof MerCustomer) {
            return false;
        }

        $status = strtolower(trim((string) $user->status));
        $role = strtolower(trim((string) $user->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isAdminRole = str_contains($role, 'admin') || str_contains($role, 'super');

        return $isActive && $isAdminRole;
    }

    protected function isPublicReadEndpoint(Request $request): bool
    {
        if (! in_array($request->method(), ['GET', 'HEAD'], true)) {
            return false;
        }

        $path = trim($request->path(), '/');

        if (preg_match('#^api/v1/mer/discounts(?:/[0-9]+)?$#', $path) === 1) {
            return true;
        }

        return preg_match('#^api/v1/mer/(?:orders|order)(?:/[^/]+)?$#', $path) === 1;
    }

    protected function errorResponse(string $message, int $statusCode, string $errorCode): \Illuminate\Http\JsonResponse
    {
        return response()->json([
            'success' => false,
            'message' => $message,
            'error_code' => $errorCode,
            'timestamp' => now()->toIso8601String(),
            'page' => 1,
            'per_page' => 20,
            'total' => 0,
            'last_page' => 1,
        ], $statusCode);
    }
}
