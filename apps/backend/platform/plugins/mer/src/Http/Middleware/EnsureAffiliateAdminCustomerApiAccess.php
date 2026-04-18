<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureAffiliateAdminCustomerApiAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $authenticatedUser = $request->user();

        if (! $this->hasAccessToken($authenticatedUser)) {
            return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
        }

        if ($authenticatedUser instanceof MerCustomer && $this->isAllowedMerCustomer($authenticatedUser)) {
            return $next($request);
        }

        return $this->errorResponse(
            'API này chỉ cho phép token admin Botble hoặc token MER customer hợp lệ.',
            403,
            'AFFILIATE_ADMIN_CUSTOMER_ACCESS_REQUIRED'
        );
    }

    protected function hasAccessToken(mixed $user): bool
    {
        return $user instanceof MerCustomer
            && method_exists($user, 'currentAccessToken')
            && $user->currentAccessToken();
    }

    protected function isAllowedMerCustomer(MerCustomer $customer): bool
    {
        $status = strtolower(trim((string) $customer->status));
        $role = strtolower(trim((string) $customer->role));

        $isActive = in_array($status, ['active', 'activated'], true);

        if (! $isActive) {
            return false;
        }

        if (in_array($role, ['customer', 'affiliate', 'admin'], true)) {
            return true;
        }

        return str_contains($role, 'admin') || str_contains($role, 'affiliate');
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
