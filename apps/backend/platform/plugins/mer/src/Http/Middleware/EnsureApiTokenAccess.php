<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureApiTokenAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($this->hasAccessToken($user)) {
            return $next($request);
        }

        return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
    }

    protected function hasAccessToken(mixed $user): bool
    {
        return $user instanceof MerCustomer
            && method_exists($user, 'currentAccessToken')
            && $user->currentAccessToken();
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
