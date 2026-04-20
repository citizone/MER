<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class AuthenticateMerApiToken
{
    public function __construct(protected MerAccessTokenService $tokenService)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $accessToken = $this->tokenService->resolveFromBearerToken($request->bearerToken());

        if (! $accessToken) {
            return $this->errorResponse('Bearer token is invalid or expired', 401, 'API_TOKEN_INVALID');
        }

        $customer = $accessToken->customer;

        if (! $customer instanceof MerCustomer) {
            return $this->errorResponse('Bearer token is invalid or expired', 401, 'API_TOKEN_INVALID');
        }

        $customer->setCurrentAccessToken($accessToken);

        $request->attributes->set('mer_access_token', $accessToken);
        $request->attributes->set('mer_auth_customer', $customer);
        $request->setUserResolver(static fn (?string $guard = null): MerCustomer => $customer);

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
