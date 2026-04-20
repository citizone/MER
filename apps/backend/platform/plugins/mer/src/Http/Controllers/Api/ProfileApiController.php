<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerAccessToken;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\MerCartService;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Support\MerMediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Customers
 */
class ProfileApiController extends BaseApiController
{
    /**
     * Register new customer
     *
     * @bodyParam email string required Email address. Example: duy@gmail.com
     * @bodyParam password string required Password (min 6 chars). Example: 123456
     * @bodyParam firstName string required First name. Example: Duy
     * @bodyParam lastName string required Last name. Example: Nguyễn
     * @bodyParam phoneNumber string optional Phone number. Example: 0945673399
     * @responseField data.token string Access token for Bearer auth.
     * @responseField data.token_type string Token type. Example: Bearer
     * @response 201 {"success":true,"message":"Đăng ký thành công!","data":{"token":"1|exampletoken","token_type":"Bearer","customer":{"id":1}}}
     * @response 422 {"message":"The given data was invalid.","errors":{"ref":["Mã giới thiệu do hệ thống quản lý, không cho phép truyền từ client."]}}
     */
    public function register(
        Request $request,
        AffiliateService $affiliateService,
        MerAccessTokenService $tokenService
    ): JsonResponse
    {
        try {
            $validated = $request->validate([
                'email' => 'required|email|unique:mer_customers,email',
                'password' => 'required|string|min:6',
                'firstName' => 'required|string|max:255',
                'lastName' => 'required|string|max:255',
                'phoneNumber' => 'nullable|string|max:20',
                'city' => 'nullable|string|max:255',
                'address' => 'nullable|string|max:1000',
                'bankName' => 'nullable|string|max:255',
                'bankAccountNumber' => 'nullable|string|max:50',
                'bankAccountHolder' => 'nullable|string|max:255',
            ]);

            $protectedReferralFields = ['ref', 'referral_code', 'referralCode'];
            $forbiddenInputs = collect($protectedReferralFields)
                ->filter(fn (string $field): bool => $request->exists($field))
                ->values();

            if ($forbiddenInputs->isNotEmpty()) {
                throw ValidationException::withMessages(
                    $forbiddenInputs
                        ->mapWithKeys(fn (string $field): array => [
                            $field => ['Mã giới thiệu do hệ thống quản lý, không cho phép truyền từ client.'],
                        ])
                        ->all()
                );
            }

            $customer = MerCustomer::query()->create([
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
                'first_name' => $validated['firstName'],
                'last_name' => $validated['lastName'],
                'phone_number' => $validated['phoneNumber'] ?? null,
                'city' => $validated['city'] ?? null,
                'address' => $validated['address'] ?? null,
                'bank_name' => $validated['bankName'] ?? null,
                'bank_account_number' => $validated['bankAccountNumber'] ?? null,
                'bank_account_holder' => $validated['bankAccountHolder'] ?? null,
                'status' => 'active',
                'role' => 'customer',
                'affiliate_status' => 'inactive',
            ]);

            $customer = $affiliateService->ensureReferralCode($customer);
            $expiresHours = max(1, (int) setting('mer_customer_token_expiry_hours', 48));
            $token = $tokenService->issueToken(
                $customer,
                $this->resolveAccessTokenName($request),
                ['*'],
                now()->addHours($expiresHours),
                $request
            );
            $this->rememberApiKeyFallbackCustomer($request, $customer);

            MerCustomerActivityLog::log('register', $customer->id, 'Customer registered successfully');

            return $this->apiSuccessResponse([
                'token' => $token,
                'token_type' => 'Bearer',
                'customer' => $this->transformCustomer($customer),
            ], 'Đăng ký thành công!', 201);
        } catch (ValidationException $e) {
            MerCustomerActivityLog::log('register_failed', null, 'Registration failed: ' . $e->getMessage(), [
                'email' => $request->input('email'),
                'errors' => $e->errors(),
            ]);

            throw $e;
        } catch (\Throwable $e) {
            MerCustomerActivityLog::log('register_error', null, 'Registration error: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Login customer
     *
     * @bodyParam email string required Email address. Example: duy@gmail.com
     * @bodyParam password string required Password. Example: 123456
     * @bodyParam guest_token string optional Guest token để merge cart khi đăng nhập. Example: 7f3c2d06-6e90-49a2-9792-4ce16a2b0bb3
     * @responseField data.token string Access token for Bearer auth.
     * @responseField data.token_type string Token type. Example: Bearer
     * @response 200 {"success":true,"message":"Đăng nhập thành công!","data":{"token":"1|exampletoken","token_type":"Bearer","customer":{"id":1}}}
     */
    public function login(
        Request $request,
        AffiliateService $affiliateService,
        MerCartService $cartService,
        MerAccessTokenService $tokenService
    ): JsonResponse
    {
        try {
            $validated = $request->validate([
                'email' => 'required|string|max:255',
                'password' => 'required',
                'guest_token' => 'nullable|string|max:100',
            ]);

            $login = trim((string) $validated['email']);

            $customer = MerCustomer::query()
                ->where(function ($query) use ($login): void {
                    $query
                        ->where('email', $login)
                        ->orWhere('phone_number', $login);
                })
                ->first();

            if (! $customer || ! Hash::check($validated['password'], $customer->password)) {
                MerCustomerActivityLog::log('login_failed', $customer?->id, 'Invalid credentials', [
                    'login' => $login,
                ]);

                throw ValidationException::withMessages([
                    'email' => ['Email hoặc mật khẩu không đúng.'],
                ]);
            }

            if ($customer->status !== 'active') {
                MerCustomerActivityLog::log('login_failed', $customer->id, 'Account inactive');

                throw ValidationException::withMessages([
                    'email' => ['Tài khoản đã bị vô hiệu hóa.'],
                ]);
            }

            $customer = $affiliateService->ensureReferralCode($customer);
            $customer->touchLastLoginAt();

            $expiresHours = max(1, (int) setting('mer_customer_token_expiry_hours', 48));
            $token = $tokenService->issueToken(
                $customer,
                $this->resolveAccessTokenName($request),
                ['*'],
                now()->addHours($expiresHours),
                $request
            );
            $this->rememberApiKeyFallbackCustomer($request, $customer);
            $cart = ! empty($validated['guest_token'])
                ? $cartService->mergeGuestCartToCustomer((string) $validated['guest_token'], $customer)
                : null;

            MerCustomerActivityLog::log('login', $customer->id, 'Customer logged in successfully');

            return $this->apiSuccessResponse([
                'token' => $token,
                'token_type' => 'Bearer',
                'customer' => $this->transformCustomer($customer),
                'cart' => $cart ? $cartService->buildCartResponse($cart) : null,
            ], 'Đăng nhập thành công!');
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            MerCustomerActivityLog::log('login_error', null, 'Login error: ' . $e->getMessage());
            throw $e;
        }
    }

    /**
     * Get user profile
     *
     * @authenticated
     */
    public function getProfile(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $customer = $affiliateService->ensureReferralCode($customer);

        return $this->apiSuccessResponse($this->transformProfile($customer), 'Lấy thông tin người dùng thành công!');
    }

    /**
     * Update user profile
     *
     * @authenticated
     */
    public function updateProfile(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        try {
            $validated = $request->validate([
                'firstName' => 'required|string|max:255',
                'lastName' => 'required|string|max:255',
                'phoneNumber' => 'nullable|string|max:20',
                'city' => 'nullable|string|max:255',
                'address' => 'nullable|string',
                'country' => 'nullable|string|max:255',
                'zipCode' => 'nullable|string|max:20',
                'avatarUrl' => 'nullable|string|max:500',
            ], [
                'firstName.required' => 'Tên không được để trống',
                'lastName.required' => 'Họ không được để trống',
                'phoneNumber.max' => 'Số điện thoại không đúng định dạng',
            ]);

            $customer->update([
                'first_name' => $validated['firstName'],
                'last_name' => $validated['lastName'],
                'phone_number' => $validated['phoneNumber'] ?? null,
                'city' => $validated['city'] ?? null,
                'address' => $validated['address'] ?? null,
                'country' => $validated['country'] ?? null,
                'zip_code' => $validated['zipCode'] ?? null,
                'avatar_url' => array_key_exists('avatarUrl', $validated)
                    ? $this->normalizeOptionalMediaPath($validated['avatarUrl'])
                    : $customer->avatar_url,
            ]);

            MerCustomerActivityLog::log('profile_updated', $customer->id, 'Profile updated successfully');

            $freshCustomer = $customer->fresh();

            return $this->apiSuccessResponse([
                ...$this->transformProfile($freshCustomer),
                'updatedAt' => $freshCustomer?->updated_at?->toIso8601String(),
            ], 'Cập nhật thông tin thành công');
        } catch (ValidationException $e) {
            return $this->apiValidationErrorResponse($e->errors(), 'Dữ liệu không hợp lệ.');
        }
    }

    /**
     * Change customer password
     *
     * @authenticated
     */
    public function changePassword(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        try {
            $validated = $request->validate([
                'old_password' => ['required', 'string', 'min:6', 'max:120'],
                'password' => ['required', 'string', 'min:6', 'max:120', 'confirmed'],
                'password_confirmation' => ['required', 'string', 'min:6', 'max:120'],
            ]);

            if (! Hash::check((string) $validated['old_password'], (string) $customer->password)) {
                return $this->apiValidationErrorResponse([
                    'old_password' => ['Mật khẩu hiện tại không đúng.'],
                ], 'Dữ liệu không hợp lệ.');
            }

            if (Hash::check((string) $validated['password'], (string) $customer->password)) {
                return $this->apiValidationErrorResponse([
                    'password' => ['Mật khẩu mới phải khác mật khẩu hiện tại.'],
                ], 'Dữ liệu không hợp lệ.');
            }

            $customer->forceFill([
                'password' => Hash::make((string) $validated['password']),
            ])->save();

            $currentTokenId = (int) ($customer->currentAccessToken()?->id ?? 0);
            app(MerAccessTokenService::class)->revokeOtherTokens(
                $customer,
                $currentTokenId > 0 ? $currentTokenId : null
            );

            MerCustomerActivityLog::log('password_updated', $customer->id, 'Password updated successfully');

            return $this->apiSuccessResponse(null, 'Đổi mật khẩu thành công');
        } catch (ValidationException $e) {
            return $this->apiValidationErrorResponse($e->errors(), 'Dữ liệu không hợp lệ.');
        }
    }

    /**
     * Get customer login history
     *
     * @authenticated
     */
    public function loginLogs(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $limit = max(1, min(50, (int) $request->input('limit', 5)));
        $currentTokenId = (int) ($customer->currentAccessToken()?->id ?? 0);

        $items = MerAccessToken::query()
            ->where('customer_id', (int) $customer->getKey())
            ->whereNull('revoked_at')
            ->orderByDesc('last_used_at')
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get(['id', 'name', 'created_at', 'last_used_at'])
            ->map(function (MerAccessToken $token) use ($currentTokenId): array {
                $name = (string) ($token->name ?: 'auth-token');

                return [
                    'id' => (int) $token->id,
                    'device' => $this->normalizeAccessTokenName($name),
                    'is_current' => (int) $token->id === $currentTokenId,
                    'created_at' => optional($token->created_at)->toIso8601String(),
                    'last_used_at' => optional($token->last_used_at)->toIso8601String(),
                ];
            })
            ->values();

        return $this->apiSuccessResponse([
            'items' => $items->all(),
            'total' => $items->count(),
            'last_login_at' => optional($customer->last_login_at)->toIso8601String(),
        ], 'Lấy lịch sử đăng nhập thành công');
    }

    /**
     * Upload customer avatar image
     *
     * @authenticated
     * @bodyParam file file required Avatar image file (jpg,jpeg,png,webp,gif, max 10MB).
     */
    public function uploadAvatar(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,gif', 'max:10240'],
        ]);

        $file = $validated['file'] ?? null;

        if (! $file instanceof UploadedFile) {
            return $this->apiValidationErrorResponse([
                'file' => ['Invalid upload file.'],
            ], 'Dữ liệu không hợp lệ.');
        }

        $storedPath = MerMediaStorage::storeUploadedFile($file, 'customers-avatar');
        $customer->forceFill([
            'avatar_url' => $storedPath,
        ])->save();

        MerCustomerActivityLog::log('avatar_uploaded', $customer->id, 'Avatar uploaded successfully');

        $freshCustomer = $customer->fresh();

        return $this->apiSuccessResponse([
            ...$this->transformProfile($freshCustomer),
            'avatar_path' => MerMediaStorage::normalizePath($storedPath),
            'avatar_url' => $this->resolveMediaPublicUrl($freshCustomer?->avatar_url),
        ], 'Tải ảnh đại diện thành công');
    }

    /**
     * Logout customer
     *
     * @authenticated
     */
    public function logout(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if ($customer && $request->user()?->currentAccessToken()) {
            MerCustomerActivityLog::log('logout', $customer->id, 'Customer logged out');
            $tokenService->revokeCurrentToken($request);
        }

        $this->forgetApiKeyFallbackCustomer($request);

        return $this->apiSuccessResponse(null, 'Đăng xuất thành công!');
    }

    /**
     * Add or update bank account
     *
     * @authenticated
     * @bodyParam bankName string required Bank name. Example: Vietcombank
     * @bodyParam bankAccountNumber string required Bank account number. Example: 0123456789
     * @bodyParam bankAccountHolder string required Bank account holder name. Example: NGUYEN VAN A
     */
    public function updateBankAccount(Request $request): JsonResponse
    {
        $authCustomer = $this->resolveAuthenticatedCustomer($request);

        if (! $authCustomer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $customer = MerCustomer::query()->find($authCustomer->id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Không tìm thấy khách hàng');
        }

        try {
            $validated = $request->validate([
                'bankName' => 'required|string|max:255',
                'bankAccountNumber' => 'required|string|max:50',
                'bankAccountHolder' => 'required|string|max:255',
            ], [
                'bankName.required' => 'Tên ngân hàng không được để trống',
                'bankAccountNumber.required' => 'Số tài khoản không được để trống',
                'bankAccountHolder.required' => 'Tên chủ tài khoản không được để trống',
            ]);

            if ($this->hasBankAccount($customer)) {
                MerCustomerActivityLog::log(
                    'bank_account_update_blocked',
                    $customer->id,
                    'Blocked bank account update because customer already has bank account'
                );

                return $this->apiErrorResponse(
                    'Bạn đã có tài khoản ngân hàng. Vui lòng liên hệ admin: "cập nhật lại cho tôi".',
                    403,
                    null,
                    ['code' => 'BANK_ACCOUNT_UPDATE_FORBIDDEN']
                );
            }

            $customer->update([
                'bank_name' => $validated['bankName'],
                'bank_account_number' => $validated['bankAccountNumber'],
                'bank_account_holder' => $validated['bankAccountHolder'],
            ]);

            MerCustomerActivityLog::log('bank_account_created', $customer->id, 'Bank account created successfully');

            return $this->apiSuccessResponse([
                'bankName' => $customer->bank_name,
                'bankAccountNumber' => $customer->bank_account_number,
                'bankAccountHolder' => $customer->bank_account_holder,
                'updatedAt' => $customer->updated_at?->toIso8601String(),
            ], 'Thêm thông tin ngân hàng thành công');
        } catch (ValidationException $e) {
            return $this->apiValidationErrorResponse($e->errors(), 'Dữ liệu không hợp lệ.');
        }
    }

    /**
     * Get bank account info
     *
     * @authenticated
     */
    public function getBankAccount(Request $request): JsonResponse
    {
        $authCustomer = $this->resolveAuthenticatedCustomer($request);

        if (! $authCustomer) {
            return $this->apiErrorResponse('Unauthorized', 401);
        }

        $customer = MerCustomer::query()->find($authCustomer->id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Không tìm thấy khách hàng');
        }

        if (! $this->hasBankAccount($customer)) {
            return $this->apiNotFoundResponse('Không tìm thấy thông tin tài khoản ngân hàng');
        }

        return $this->apiSuccessResponse([
            'bankName' => $customer->bank_name,
            'bankAccountNumber' => $customer->bank_account_number,
            'bankAccountHolder' => $customer->bank_account_holder,
        ], 'Lấy thông tin ngân hàng thành công');
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function hasBankAccount(MerCustomer $customer): bool
    {
        return filled($customer->bank_name)
            || filled($customer->bank_account_number)
            || filled($customer->bank_account_holder);
    }

    protected function rememberApiKeyFallbackCustomer(Request $request, MerCustomer $customer): void
    {
        Cache::put(
            $this->apiKeyFallbackCacheKey($request),
            (int) $customer->getKey(),
            now()->addHours(2)
        );
    }

    protected function forgetApiKeyFallbackCustomer(Request $request): void
    {
        Cache::forget($this->apiKeyFallbackCacheKey($request));
    }

    protected function apiKeyFallbackCacheKey(Request $request): string
    {
        $ip = (string) $request->ip();
        $userAgent = (string) $request->userAgent();

        return 'api-key-mer_customer-user:' . sha1($ip . '|' . $userAgent);
    }

    protected function transformCustomer(MerCustomer $customer): array
    {
        $affiliateLevel = $this->resolveAffiliateLevel($customer);
        $affiliateLevelNumber = $this->resolveAffiliateLevelNumber($customer);

        return [
            'id' => (int) $customer->id,
            'email' => (string) $customer->email,
            'firstName' => (string) ($customer->first_name ?? ''),
            'lastName' => (string) ($customer->last_name ?? ''),
            'phoneNumber' => (string) ($customer->phone_number ?? ''),
            'status' => (string) ($customer->status ?? 'inactive'),
            'role' => (string) ($customer->role ?? 'customer'),
            'referralCode' => (string) ($customer->referral_code ?? ''),
            'referralUrl' => $customer->referral_code ? url('/?ref=' . $customer->referral_code) : null,
            'affiliateStatus' => (string) ($customer->affiliate_status ?? 'inactive'),
            'affiliateStatusLabel' => (string) ($customer->affiliate_status_label ?? 'Inactive'),
            'affiliate_level' => $affiliateLevel,
            'affiliateLevel' => $affiliateLevel,
            'affiliate_level_number' => $affiliateLevelNumber,
            'affiliateLevelNumber' => $affiliateLevelNumber,
            'isAffiliateActive' => (bool) ($customer->is_affiliate_active ?? false),
        ];
    }

    protected function transformProfile(MerCustomer $customer): array
    {
        $affiliateLevel = $this->resolveAffiliateLevel($customer);
        $affiliateLevelNumber = $this->resolveAffiliateLevelNumber($customer);

        return [
            'id' => (int) $customer->id,
            'email' => $customer->email,
            'joinedAt' => $customer->created_at?->toIso8601String(),
            'firstName' => $customer->first_name,
            'lastName' => $customer->last_name,
            'phoneNumber' => $customer->phone_number,
            'city' => $customer->city,
            'address' => $customer->address,
            'country' => $customer->country,
            'zipCode' => $customer->zip_code,
            'avatarUrl' => $this->resolveMediaPublicUrl($customer->avatar_url),
            'bankName' => $customer->bank_name,
            'bankAccountNumber' => $customer->bank_account_number,
            'bankAccountHolder' => $customer->bank_account_holder,
            'role' => $customer->role ?? 'customer',
            'referralCode' => $customer->referral_code,
            'referralUrl' => $customer->referral_code ? url('/?ref=' . $customer->referral_code) : null,
            'affiliateStatus' => $customer->affiliate_status ?? 'inactive',
            'affiliateStatusLabel' => $customer->affiliate_status_label,
            'affiliate_level' => $affiliateLevel,
            'affiliateLevel' => $affiliateLevel,
            'affiliate_level_number' => $affiliateLevelNumber,
            'affiliateLevelNumber' => $affiliateLevelNumber,
            'affiliateRequestedAt' => $customer->affiliate_requested_at?->toIso8601String(),
            'affiliateApprovedAt' => $customer->affiliate_approved_at?->toIso8601String(),
            'affiliateRejectedAt' => $customer->affiliate_rejected_at?->toIso8601String(),
            'affiliateNote' => $customer->affiliate_note,
            'commissionPendingBalance' => (float) ($customer->commission_pending_balance ?? 0),
            'commissionBalance' => (float) ($customer->commission_balance ?? 0),
            'lifetimeCommissionEarned' => (float) ($customer->lifetime_commission_earned ?? 0),
            'totalPayoutAmount' => (float) ($customer->total_payout_amount ?? 0),
            'parentId' => $customer->parent_id ? (int) $customer->parent_id : null,
            'path' => $customer->path,
            'isAffiliateActive' => (bool) ($customer->is_affiliate_active ?? false),
        ];
    }

    protected function resolveAffiliateLevel(MerCustomer $customer): ?string
    {
        $candidates = [
            $customer->getAttribute('affiliate_level'),
            $customer->getAttribute('level_name'),
            $customer->getAttribute('rank_name'),
            $customer->affiliate_status_label,
        ];

        foreach ($candidates as $candidate) {
            $normalized = trim((string) ($candidate ?? ''));

            if ($normalized !== '') {
                return $normalized;
            }
        }

        return match ((string) ($customer->role ?? '')) {
            'admin' => 'Quản trị viên',
            'affiliate' => 'Cộng tác viên',
            'customer' => 'Khách hàng',
            default => null,
        };
    }

    protected function resolveAffiliateLevelNumber(MerCustomer $customer): int
    {
        $path = trim((string) ($customer->path ?? ''));

        if ($path === '') {
            return $customer->parent_id ? 2 : 1;
        }

        $segments = array_values(array_filter(
            explode('|', trim($path, '|')),
            fn (string $segment): bool => $segment !== ''
        ));

        return max(1, count($segments) + 1);
    }

    protected function resolveMediaPublicUrl(?string $rawValue): ?string
    {
        $value = trim((string) $rawValue);

        if ($value === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $value)) {
            return $value;
        }

        $normalizedPath = MerMediaStorage::normalizePath($value);

        if (! $normalizedPath) {
            return null;
        }

        return MerMediaStorage::toPublicUrl($normalizedPath) ?? url('/' . ltrim($normalizedPath, '/'));
    }

    protected function normalizeOptionalMediaPath(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        if ($normalized === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $normalized)) {
            $host = parse_url($normalized, PHP_URL_HOST);
            $appHost = parse_url(url('/'), PHP_URL_HOST);

            if (
                is_string($host)
                && $host !== ''
                && is_string($appHost)
                && $appHost !== ''
                && strcasecmp($host, $appHost) === 0
            ) {
                return MerMediaStorage::normalizePath($normalized) ?: null;
            }

            return $normalized;
        }

        return MerMediaStorage::normalizePath($normalized) ?: null;
    }

    protected function resolveAccessTokenName(Request $request): string
    {
        $userAgent = strtolower((string) $request->userAgent());

        if ($userAgent === '') {
            return 'auth-token';
        }

        if (str_contains($userAgent, 'iphone')) {
            return 'iPhone';
        }

        if (str_contains($userAgent, 'ipad')) {
            return 'iPad';
        }

        if (str_contains($userAgent, 'android')) {
            return 'Android Device';
        }

        if (str_contains($userAgent, 'windows')) {
            return 'Windows Browser';
        }

        if (str_contains($userAgent, 'macintosh') || str_contains($userAgent, 'mac os')) {
            return 'Mac Browser';
        }

        return 'Web Browser';
    }

    protected function normalizeAccessTokenName(string $name): string
    {
        $normalized = trim($name);
        $lower = Str::lower($normalized);

        if ($normalized === '' || in_array($lower, ['auth-token', 'auth_token'], true)) {
            return 'Web Browser';
        }

        return $normalized;
    }
}
