<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerFeatureFlag;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Support\MerFeatureRegistry;
use Botble\Mer\Support\MerSuperAdmin;
use Closure;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMerFeatureEnabled
{
    public function handle(Request $request, Closure $next, string ...$featureKeys): Response
    {
        $normalizedFeatureKeys = collect($featureKeys)
            ->flatMap(fn (string $item) => explode(',', $item))
            ->map(fn (string $item): string => MerFeatureRegistry::normalizeKey($item))
            ->filter()
            ->unique()
            ->values();

        if ($normalizedFeatureKeys->isEmpty()) {
            return $next($request);
        }

        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer instanceof MerCustomer) {
            return $this->errorResponse('Bearer token is required', 401, 'API_TOKEN_REQUIRED');
        }

        if (! $customer->isActiveMerAccount()) {
            return $this->errorResponse('Only active MER account can access this endpoint', 403, 'MER_ACCOUNT_INACTIVE');
        }

        if (MerSuperAdmin::isCustomer($customer)) {
            return $next($request);
        }

        $explicitFlags = MerCustomerFeatureFlag::query()
            ->where('customer_id', $customer->getKey())
            ->whereIn('feature_key', $normalizedFeatureKeys->all())
            ->pluck('is_enabled', 'feature_key')
            ->map(fn (mixed $enabled): bool => (bool) $enabled);

        $disabled = $normalizedFeatureKeys
            ->filter(function (string $key) use ($explicitFlags): bool {
                if ($explicitFlags->has($key)) {
                    return ! (bool) $explicitFlags->get($key);
                }

                return ! MerFeatureRegistry::defaultEnabled($key);
            })
            ->values();

        if ($disabled->isNotEmpty()) {
            return $this->errorResponse(
                'This feature is disabled for your tenant: ' . $disabled->implode(', '),
                403,
                'MER_FEATURE_DISABLED',
                [
                    'disabled_features' => $disabled->all(),
                    'contact_super_admin' => MerSuperAdmin::email(),
                ]
            );
        }

        return $next($request);
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function errorResponse(string $message, int $statusCode, string $errorCode, array $extra = []): JsonResponse
    {
        return response()->json(array_merge([
            'success' => false,
            'message' => $message,
            'error_code' => $errorCode,
            'timestamp' => now()->toIso8601String(),
            'page' => 1,
            'per_page' => 20,
            'total' => 0,
            'last_page' => 1,
        ], $extra), $statusCode);
    }
}
