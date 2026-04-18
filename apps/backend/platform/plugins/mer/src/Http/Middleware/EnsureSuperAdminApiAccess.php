<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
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

        if (! $this->isMerSuperAdminCustomer($authenticatedUser)) {
            return $this->errorResponse('Only super admin can access this endpoint', 403, 'SUPER_ADMIN_REQUIRED');
        }

        return $next($request);
    }

    protected function hasAccessToken(mixed $user): bool
    {
        return $user instanceof MerCustomer
            && method_exists($user, 'currentAccessToken')
            && $user->currentAccessToken();
    }

    protected function isMerSuperAdminCustomer(mixed $user): bool
    {
        if (! $user instanceof MerCustomer) {
            return false;
        }

        $status = strtolower(trim((string) $user->status));
        $role = strtolower(trim((string) $user->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isSuperRole = str_contains($role, 'super');

        return $isActive && $isSuperRole;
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
