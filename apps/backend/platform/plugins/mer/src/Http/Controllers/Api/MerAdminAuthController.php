<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

/**
     * @group MER
     * @subgroup Admin Auth
 */
class MerAdminAuthController extends BaseApiController
{
    public function login(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'string', 'max:255'],
            'password' => ['required', 'string', 'min:6', 'max:120'],
        ]);

        $login = trim((string) $validated['email']);

        $admin = $this->resolveMerAdmin($login, (string) $validated['password']);

        if (! $admin instanceof MerCustomer) {
            return $this->apiValidationErrorResponse([
                'email' => ['Email hoặc mật khẩu không đúng.'],
            ]);
        }

        if (! $this->isActiveMerAdmin($admin)) {
            return $this->apiErrorResponse('Only active MER admin account can login to MER admin API', 403);
        }

        $admin->touchLastLoginAt();

        $defaultExpiryHours = 720; // 30 days default to avoid frequent admin session invalidation.
        $expiresHours = max(1, (int) setting('mer_admin_token_expiry_hours', $defaultExpiryHours));
        $token = $tokenService->issueToken(
            $admin,
            $this->resolveTokenName($request),
            ['admin:*'],
            now()->addHours($expiresHours),
            $request
        );

        return $this->apiSuccessResponse([
            'token' => $token,
            'token_type' => 'Bearer',
            'admin' => $this->transformAdmin($admin->fresh()),
        ], 'Đăng nhập admin MER thành công');
    }

    public function me(Request $request): JsonResponse
    {
        $admin = $request->user();

        if (! $admin instanceof MerCustomer || ! $this->isActiveMerAdmin($admin)) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        return $this->apiSuccessResponse($this->transformAdmin($admin), 'Admin profile retrieved successfully');
    }

    public function logout(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $admin = $request->user();

        if (! $admin instanceof MerCustomer || ! $this->isActiveMerAdmin($admin)) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $tokenService->revokeCurrentToken($request);

        return $this->apiSuccessResponse(null, 'Đăng xuất admin MER thành công');
    }

    protected function isActiveMerAdmin(MerCustomer $customer): bool
    {
        return $customer->isMerAdmin() || $customer->hasMerPermission('mer.admin.access');
    }

    protected function transformAdmin(MerCustomer $admin): array
    {
        return [
            'id' => (int) $admin->getKey(),
            'email' => (string) $admin->email,
            'first_name' => (string) ($admin->first_name ?? ''),
            'last_name' => (string) ($admin->last_name ?? ''),
            'full_name' => $admin->full_name,
            'phone_number' => (string) ($admin->phone_number ?? ''),
            'role' => (string) ($admin->role ?? 'admin'),
            'status' => (string) ($admin->status ?? 'inactive'),
            'last_login_at' => optional($admin->last_login_at)->toIso8601String(),
        ];
    }

    protected function resolveTokenName(Request $request): string
    {
        $userAgent = strtolower((string) $request->userAgent());

        if ($userAgent === '') {
            return 'admin-web';
        }

        if (str_contains($userAgent, 'iphone')) {
            return 'admin-iphone';
        }

        if (str_contains($userAgent, 'android')) {
            return 'admin-android';
        }

        if (str_contains($userAgent, 'windows')) {
            return 'admin-windows';
        }

        if (str_contains($userAgent, 'macintosh') || str_contains($userAgent, 'mac os')) {
            return 'admin-mac';
        }

        return 'admin-web';
    }

    protected function resolveMerAdmin(string $login, string $password): ?MerCustomer
    {
        $customer = MerCustomer::query()
            ->where(function ($query) use ($login): void {
                $query
                    ->where('email', $login)
                    ->orWhere('phone_number', $login);
            })
            ->first();

        if (! $customer instanceof MerCustomer) {
            return null;
        }

        if (! Hash::check($password, (string) $customer->password)) {
            return null;
        }

        return $customer;
    }
}
