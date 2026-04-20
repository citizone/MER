<?php

namespace Botble\Mer\Http\Middleware;

use Botble\ACL\Models\User;
use Botble\Mer\Models\MerCustomer;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureMerWebSuperAdminAccess
{
    public function handle(Request $request, Closure $next): Response
    {
        $authenticatedUser = auth()->user();

        if ($authenticatedUser instanceof User && $authenticatedUser->isSuperUser()) {
            return $next($request);
        }

        if ($authenticatedUser instanceof MerCustomer && $authenticatedUser->isMerAdmin()) {
            return $next($request);
        }

        abort(403, 'Only MER admins can access MER workspace.');
    }
}
