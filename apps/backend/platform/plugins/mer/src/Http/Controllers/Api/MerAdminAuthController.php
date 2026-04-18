<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\ACL\Models\User;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @group MER  * @subgroup Admin Auth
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

        $admin = $this->resolveApiAdmin($login, (string) $validated['password']);

        if (! $admin instanceof MerCustomer) {
            return $this->apiValidationErrorResponse([
                'email' => ['Email hoặc mật khẩu không đúng.'],
            ]);
        }

        if (! $this->isActiveSuperAdmin($admin)) {
            return $this->apiErrorResponse('Only active super admin account can login to MER admin API', 403);
        }

        $admin->touchLastLoginAt();

        $expiresHours = max(1, (int) setting('mer_admin_token_expiry_hours', 24));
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

        if (! $admin instanceof MerCustomer || ! $this->isActiveSuperAdmin($admin)) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        return $this->apiSuccessResponse($this->transformAdmin($admin), 'Admin profile retrieved successfully');
    }

    public function logout(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $admin = $request->user();

        if (! $admin instanceof MerCustomer || ! $this->isActiveSuperAdmin($admin)) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $tokenService->revokeCurrentToken($request);

        return $this->apiSuccessResponse(null, 'Đăng xuất admin MER thành công');
    }

    protected function isActiveSuperAdmin(MerCustomer $customer): bool
    {
        $status = Str::lower(trim((string) $customer->status));
        $role = Str::lower(trim((string) $customer->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isAdminRole = str_contains($role, 'super');

        return $isActive && $isAdminRole;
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

    protected function resolveApiAdmin(string $login, string $password): ?MerCustomer
    {
        $customer = MerCustomer::query()
            ->where(function ($query) use ($login): void {
                $query
                    ->where('email', $login)
                    ->orWhere('phone_number', $login);
            })
            ->first();

        if ($customer instanceof MerCustomer && Hash::check($password, (string) $customer->password)) {
            if ($this->isActiveSuperAdmin($customer)) {
                return $customer;
            }

            $fallback = $this->resolveBotbleSuperAdmin($login, $password);

            return $fallback ?? $customer;
        }

        return $this->resolveBotbleSuperAdmin($login, $password);
    }

    protected function resolveBotbleSuperAdmin(string $login, string $password): ?MerCustomer
    {
        if (! class_exists(User::class)) {
            return null;
        }

        $botbleUser = User::query()
            ->where(function ($query) use ($login): void {
                $query
                    ->where('email', $login)
                    ->orWhere('username', $login);
            })
            ->first();

        if (! $botbleUser instanceof User || ! Hash::check($password, (string) $botbleUser->password)) {
            return null;
        }

        if (! $this->isBotbleSuperAdmin($botbleUser)) {
            return null;
        }

        return $this->syncMerSuperAdminFromBotbleUser($botbleUser, $password);
    }

    protected function isBotbleSuperAdmin(User $user): bool
    {
        if ($user->isSuperUser()) {
            return true;
        }

        $permissions = is_array($user->permissions) ? $user->permissions : [];

        return (bool) ($permissions['superuser'] ?? false);
    }

    protected function syncMerSuperAdminFromBotbleUser(User $user, string $plainPassword): MerCustomer
    {
        $email = trim((string) $user->email);
        $phone = trim((string) $user->phone);

        $customerQuery = MerCustomer::query();

        if ($email !== '' || $phone !== '') {
            $customerQuery->where(function ($query) use ($email, $phone): void {
                if ($email !== '') {
                    $query->orWhere('email', $email);
                }

                if ($phone !== '') {
                    $query->orWhere('phone_number', $phone);
                }
            });
        } else {
            $customerQuery->whereRaw('1 = 0');
        }

        $customer = $customerQuery->first();

        if (! $customer instanceof MerCustomer) {
            $customer = new MerCustomer();
        }

        if ($email !== '') {
            $customer->email = Str::lower($email);
        }

        if ($phone !== '') {
            $customer->phone_number = $phone;
        }

        $customer->first_name = (string) ($user->first_name ?? $customer->first_name ?? 'Super');
        $customer->last_name = (string) ($user->last_name ?? $customer->last_name ?? 'Admin');
        $customer->status = 'active';
        $customer->role = 'super_admin';

        if (trim((string) $customer->affiliate_status) === '') {
            $customer->affiliate_status = 'active';
        }

        if (! $customer->exists || ! Hash::check($plainPassword, (string) $customer->password)) {
            $customer->password = Hash::make($plainPassword);
        }

        $customer->save();

        return $customer->fresh() ?? $customer;
    }
}
