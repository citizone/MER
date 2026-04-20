<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMerApiPermission
{
    public function handle(Request $request, Closure $next, string ...$permissionFlags): Response
    {
        $authenticatedUser = $request->user();

        if (! $authenticatedUser instanceof MerCustomer) {
            return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
        }

        if (! $authenticatedUser->isActiveMerAccount()) {
            return $this->errorResponse('Only active MER account can access this endpoint', 403, 'MER_ACCOUNT_INACTIVE');
        }

        if ($authenticatedUser->isMerAdmin()) {
            return $next($request);
        }

        $normalizedFlags = collect($permissionFlags)
            ->map(fn (string $flag): string => strtolower(trim($flag)))
            ->filter()
            ->unique()
            ->values();

        if ($normalizedFlags->isEmpty()) {
            return $next($request);
        }

        $hasPermission = $normalizedFlags->contains(
            fn (string $flag): bool => $authenticatedUser->hasMerPermission($flag)
        );

        if ($hasPermission) {
            return $next($request);
        }

        return $this->errorResponse(
            'This endpoint requires MER IAM permission: ' . $normalizedFlags->implode(', '),
            403,
            'MER_PERMISSION_REQUIRED'
        );
    }

    protected function errorResponse(string $message, int $statusCode, string $errorCode): JsonResponse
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
