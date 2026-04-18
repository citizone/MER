<?php

namespace Botble\Mer\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class OptionalMerApiKeyAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $providedApiKey = trim((string) $request->header('X-API-KEY', ''));

        if ($providedApiKey === '') {
            return $next($request);
        }

        $configuredApiKey = trim((string) setting('mer_public_api_key', ''));

        if ($configuredApiKey === '' || ! hash_equals($configuredApiKey, $providedApiKey)) {
            return $this->errorResponse('Invalid MER API key', 401, 'MER_API_KEY_INVALID');
        }

        $request->attributes->set('mer_api_key_authenticated', true);

        return $next($request);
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
