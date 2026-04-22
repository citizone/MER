<?php

namespace Botble\Mer\Http\Middleware;

use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Support\MerExchangeContext;
use Botble\Mer\Support\MerSuperAdmin;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ResolveMerExchangeContext
{
    public function handle(Request $request, Closure $next): Response
    {
        $context = app(MerExchangeContext::class);
        $context->clear();

        $customer = $this->resolveAuthenticatedCustomer($request);

        if ($customer instanceof MerCustomer && $customer->isActiveMerAccount()) {
            if (MerSuperAdmin::isCustomer($customer)) {
                $requestedExchangeId = (int) $request->input('exchange_id', $request->query('exchange_id'));

                if ($requestedExchangeId > 0) {
                    $context->set($requestedExchangeId);
                }
            } else {
                $customerExchangeId = (int) ($customer->exchange_id ?? 0);

                if ($customerExchangeId > 0) {
                    $context->set($customerExchangeId);
                }
            }
        }

        try {
            return $next($request);
        } finally {
            $context->clear();
        }
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $requestUser = $request->user();

        if ($requestUser instanceof MerCustomer) {
            return $requestUser;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }
}
