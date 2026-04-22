<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Support\MerSuperAdmin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSuperAdminApiAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $authenticatedUser = $request->user();

        if (! $this->hasAccessToken($authenticatedUser)) {
            return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
        }

        if (! $this->isActiveMerCustomer($authenticatedUser)) {
            return $this->errorResponse('Only active MER account can access this endpoint', 403, 'MER_ACCOUNT_INACTIVE');
        }

        if (! $this->isConfiguredSuperAdmin($authenticatedUser)) {
            return $this->errorResponse(
                'Only configured super admin can access this endpoint',
                403,
                'SUPER_ADMIN_REQUIRED'
            );
        }

        return $next($request);
    }

    protected function hasAccessToken(mixed $user): bool
    {
        return $user instanceof MerCustomer
            && method_exists($user, 'currentAccessToken')
            && $user->currentAccessToken();
    }

    protected function isActiveMerCustomer(mixed $user): bool
    {
        return $user instanceof MerCustomer && $user->isActiveMerAccount();
    }

    protected function isConfiguredSuperAdmin(mixed $user): bool
    {
        return $user instanceof MerCustomer && MerSuperAdmin::isCustomer($user);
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
