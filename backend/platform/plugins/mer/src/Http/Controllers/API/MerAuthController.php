<?php

namespace Botble\Mer\Http\Controllers\API;

use Botble\ACL\Models\User;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Ecommerce\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Sanctum\PersonalAccessToken;

class MerAuthController extends BaseController
{
    /**
     * POST /api/v2/auth/login
     * Đăng nhập cho Khách Hàng (Customer) hoặc Quản trị viên (Admin)
     */
    public function login(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'login' => 'required|string', // Email hoặc Phone hoặc Username
            'password' => 'required|string',
            'type' => 'nullable|string|in:customer,admin,auto',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.invalid_data'),
                'errors' => $validator->errors(),
            ], 422);
        }

        $login = trim($request->input('login'));
        $password = $request->input('password');
        $type = $request->input('type', 'auto');

        $user = null;
        $userType = 'customer';
        $abilities = ['customer'];

        // 1. Thử đăng nhập Khách Hàng (Customer)
        if ($type === 'customer' || $type === 'auto') {
            $customer = Customer::query()
                ->where(function ($q) use ($login) {
                    $q->where('email', $login)
                        ->orWhere('phone', $login);
                })
                ->first();

            if ($customer && Hash::check($password, $customer->password)) {
                $user = $customer;
                $userType = 'customer';
                $abilities = ['customer', 'orders:create', 'orders:read', 'profile:manage'];
            }
        }

        // 2. Thử đăng nhập Admin (User) nếu chưa khớp customer hoặc type là admin
        if (! $user && ($type === 'admin' || $type === 'auto')) {
            $adminUser = User::query()
                ->where(function ($q) use ($login) {
                    $q->where('email', $login)
                        ->orWhere('username', $login);
                })
                ->first();

            if ($adminUser && Hash::check($password, $adminUser->password)) {
                $user = $adminUser;
                $userType = 'admin';
                $abilities = $adminUser->isSuperUser() ? ['*'] : ['read', 'write', 'delete'];
                if (! $adminUser->hasPermission('mer.index')) {
                    return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.api_key_insufficient_permission', ['permission' => 'mer.index'])], 403);
                }
            }
        }

        if (! $user) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.login_invalid_credentials'),
            ], 401);
        }

        // Tạo Sanctum Personal Access Token
        $token = $user->createToken('mer-api-token', $abilities)->plainTextToken;

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.login_success'),
            'data' => [
                'token' => $token,
                'token_type' => 'Bearer',
                'user_type' => $userType,
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name ?? trim(($user->first_name ?? '') . ' ' . ($user->last_name ?? '')),
                    'email' => $user->email,
                    'phone' => $user->phone ?? null,
                    'avatar' => $user->avatar_url ?? null,
                ],
                'abilities' => $abilities,
            ],
        ]);
    }

    /**
     * POST /api/v2/auth/register
     * Đăng ký tài khoản Khách Hàng (Customer) mới
     */
    public function register(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:ec_customers,email',
            'phone' => 'nullable|string|max:20',
            'password' => 'required|string|min:6|confirmed',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.register_invalid_data'),
                'errors' => $validator->errors(),
            ], 422);
        }

        $customer = new Customer();
        $customer->name = trim($request->input('name'));
        $customer->email = strtolower(trim($request->input('email')));
        $customer->phone = $request->input('phone');
        $customer->password = Hash::make($request->input('password'));
        $customer->status = 'activated';
        $customer->save();

        // Tạo token đăng nhập ngay sau khi đăng ký
        $abilities = ['customer', 'orders:create', 'orders:read', 'profile:manage'];
        $token = $customer->createToken('mer-api-token', $abilities)->plainTextToken;

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.register_success'),
            'data' => [
                'token' => $token,
                'token_type' => 'Bearer',
                'user_type' => 'customer',
                'user' => [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'email' => $customer->email,
                    'phone' => $customer->phone,
                ],
                'abilities' => $abilities,
            ],
        ], 201);
    }

    /**
     * GET /api/v2/auth/me
     * Lấy thông tin tài khoản hiện tại từ Sanctum Token
     */
    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        if (! $user) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.unauthenticated_token'),
            ], 401);
        }

        $isCustomer = $user instanceof Customer;

        return response()->json([
            'error' => false,
            'data' => [
                'user_type' => $isCustomer ? 'customer' : 'admin',
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name ?? trim(($user->first_name ?? '') . ' ' . ($user->last_name ?? '')),
                    'email' => $user->email,
                    'phone' => $user->phone ?? null,
                    'avatar' => $user->avatar_url ?? null,
                ],
            ],
        ]);
    }

    /**
     * POST /api/v2/auth/logout
     * Đăng xuất & thu hồi token Sanctum
     */
    public function logout(Request $request): JsonResponse
    {
        $token = $request->bearerToken();
        if ($token) {
            $accessToken = PersonalAccessToken::findToken($token);
            if ($accessToken) {
                $accessToken->delete();
            }
        }

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.logout_success'),
        ]);
    }

    /**
     * POST /api/v2/auth/social/{provider}
     * Đăng nhập hoặc tạo mới tài khoản qua Google, Facebook, Apple, X cho Mobile App / SPA
     */
    public function socialLogin(Request $request, string $provider): JsonResponse
    {
        $provider = strtolower(trim($provider));
        if (! in_array($provider, ['google', 'facebook', 'apple', 'x', 'twitter'])) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.unsupported_provider', ['provider' => $provider]),
            ], 400);
        }

        $validator = Validator::make($request->all(), [
            'token' => 'nullable|string',
            'identityToken' => 'nullable|string',
            'access_token' => 'nullable|string',
            'email' => 'nullable|string|email',
            'name' => 'nullable|string',
            'provider_user_id' => 'nullable|string',
            'avatar' => 'nullable|string',
        ]);

        if ($validator->fails()) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.invalid_auth_data'),
                'errors' => $validator->errors(),
            ], 422);
        }

        $token = $request->input('token') ?: $request->input('access_token');
        if (! setting('social_login_enable') || ! setting('social_login_' . $provider . '_enable')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.social_provider_disabled', ['provider' => $provider])], 403);
        }
        if (! $token || ! class_exists(\Laravel\Socialite\Facades\Socialite::class)) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.cannot_extract_user_token')], 422);
        }

        // Resolve identity through the provider; never trust client-supplied emails or unsigned JWTs.
        try {
            $social = \Botble\SocialLogin\Facades\SocialService::class;
            config()->set('services.' . $provider, [
                'client_id' => $social::setting($provider . '_app_id'),
                'client_secret' => $social::setting($provider . '_app_secret'),
            ]);
            $identity = \Laravel\Socialite\Facades\Socialite::driver($provider)->stateless()->userFromToken($token);
            $email = $identity->getEmail();
            $name = $identity->getName();
            $providerUserId = $identity->getId();
            $avatar = $identity->getAvatar();
            if (! $email || ! $providerUserId) {
                return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.cannot_extract_user_token')], 422);
            }
        } catch (\Throwable) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.unauthenticated_token')], 401);
        }

        // Tìm khách hàng theo email hoặc tạo mới
        $customer = null;
        if ($email) {
            $customer = Customer::query()->where('email', $email)->first();
        }

        // Nếu chưa tìm thấy theo email, tìm theo liên kết mạng xã hội
        if (! $customer && $providerUserId && class_exists(\Botble\SocialLogin\Models\SocialLogin::class) && Schema::hasTable('social_logins')) {
            $socialAccount = \Botble\SocialLogin\Models\SocialLogin::query()
                ->where('provider', $provider)
                ->where('provider_id', $providerUserId)
                ->first();

            if ($socialAccount && $socialAccount->user_id && $socialAccount->user_type === Customer::class) {
                $customer = Customer::query()->find($socialAccount->user_id);
            }
        }

        if (! $customer) {
            $customer = new Customer();
            $customer->name = $name ?: ucfirst($provider) . ' User';
            $customer->email = $email ?: ($providerUserId . '@' . $provider . '.social.login');
            $customer->password = Hash::make(Str::random(32));
            if ($avatar) {
                $customer->avatar = $avatar;
            }
            $customer->confirmed_at = now();
            $customer->save();
        }

        // Lưu / Cập nhật liên kết Social Login
        if (class_exists(\Botble\SocialLogin\Models\SocialLogin::class) && Schema::hasTable('social_logins') && $providerUserId) {
            try {
                \Botble\SocialLogin\Models\SocialLogin::query()->updateOrCreate(
                    [
                        'provider' => $provider,
                        'provider_id' => (string) $providerUserId,
                    ],
                    [
                        'user_id' => $customer->id,
                        'user_type' => Customer::class,
                        'token' => $token ? substr($token, 0, 500) : null,
                    ]
                );
            } catch (\Throwable $e) {
                \Illuminate\Support\Facades\Log::warning('[MER Social Login] save social_logins error: ' . $e->getMessage());
            }
        }

        $abilities = ['customer', 'orders:create', 'orders:read', 'profile:manage'];
        $sanctumToken = $customer->createToken('mer-api-token', $abilities)->plainTextToken;

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.auth_social_login_success', ['provider' => ucfirst($provider)]),
            'data' => [
                'token' => $sanctumToken,
                'token_type' => 'Bearer',
                'user_type' => 'customer',
                'provider' => $provider,
                'user' => [
                    'id' => $customer->id,
                    'name' => $customer->name,
                    'email' => $customer->email,
                    'phone' => $customer->phone ?? null,
                    'avatar' => $customer->avatar_url ?? ($avatar ?: null),
                ],
                'abilities' => $abilities,
            ],
        ]);
    }

    /**
     * POST /api/v2/auth/social/callback
     */
    public function socialCallback(Request $request): JsonResponse
    {
        $provider = $request->input('provider', 'google');
        return $this->socialLogin($request, $provider);
    }
}
