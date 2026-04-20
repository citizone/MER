<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Requests\MerCustomerProfileRequest;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Support\MerCustomerLogger;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Carbon;
use Throwable;

/**
     * @group MER
     * @subgroup Customer Auth
     * 
     * Customer authentication and profile
 */
class MerCustomerAuthController extends BaseApiController
{
    /**
     * Register MER customer
     *
     * @unauthenticated
     * @bodyParam email string required Customer email. Example: duy@gmail.com
     * @bodyParam password string required Password. Example: 123456
     * @bodyParam password_confirmation string required Password confirmation. Example: 123456
     * @bodyParam firstName string required First name. Example: Duy
     * @bodyParam lastName string required Last name. Example: Nguyen
     * @bodyParam phoneNumber string optional Phone number. Example: 0945673399
     */
    public function register(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        try {
            $validated = $request->validate([
                'email' => ['required', 'email', 'max:255', 'unique:mer_customers,email'],
                'password' => ['required', 'string', 'min:6', 'confirmed'],
                'firstName' => ['required', 'string', 'max:120'],
                'lastName' => ['required', 'string', 'max:120'],
                'phoneNumber' => ['nullable', 'string', 'max:30'],
                'city' => ['nullable', 'string', 'max:120'],
                'address' => ['nullable', 'string', 'max:500'],
                'country' => ['nullable', 'string', 'max:120'],
                'zipCode' => ['nullable', 'string', 'max:30'],
                'avatarUrl' => ['nullable', 'string', 'max:500'],
            ]);

            $customer = MerCustomer::query()->create([
                'email' => $validated['email'],
                'password' => $validated['password'],
                'first_name' => $validated['firstName'],
                'last_name' => $validated['lastName'],
                'phone_number' => $validated['phoneNumber'] ?? null,
                'city' => $validated['city'] ?? null,
                'address' => $validated['address'] ?? null,
                'country' => $validated['country'] ?? null,
                'zip_code' => $validated['zipCode'] ?? null,
                'avatar_url' => $validated['avatarUrl'] ?? null,
                'status' => setting('mer_customer_default_status', 'activated'),
            ]);

            $token = $tokenService->issueToken(
                $customer,
                'mer-customer-auth',
                ['*'],
                Carbon::now()->addHours((int) setting('mer_customer_token_expiry_hours', 48)),
                $request
            );

            MerCustomerLogger::info('register_success', $customer, $request, 'MER customer registered successfully.', referenceType: MerCustomer::class, referenceId: (int) $customer->getKey());

            return $this->apiSuccessResponse([
                'customer' => $this->transformCustomer($customer),
                'token' => $token,
                'token_type' => 'Bearer',
            ], 'Registration successful', 201);
        } catch (Throwable $exception) {
            MerCustomerLogger::error('register_failed', null, $request, $exception, 'MER customer registration failed.', context: ['email' => $request->input('email')]);

            throw $exception;
        }
    }

    /**
     * Login MER customer
     *
     * @unauthenticated
     * @bodyParam email string required Customer email. Example: duy@gmail.com
     * @bodyParam password string required Password. Example: 123456
     */
    public function login(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
            'password' => ['required', 'string', 'min:6'],
        ]);

        $customer = MerCustomer::query()->where('email', $validated['email'])->first();

        if (! $customer || ! Hash::check($validated['password'], $customer->password)) {
            MerCustomerLogger::error('login_failed', $customer, $request, null, 'Email or password is incorrect.', context: ['email' => $validated['email']]);

            return $this->apiErrorResponse('Email or password is incorrect', 401);
        }

        if ($customer->status !== 'activated') {
            MerCustomerLogger::error('login_blocked', $customer, $request, null, 'Customer account is not activated.');

            return $this->apiErrorResponse('Account is not activated', 422);
        }

        $customer->touchLastLoginAt();
        $token = $tokenService->issueToken(
            $customer,
            'mer-customer-auth',
            ['*'],
            Carbon::now()->addHours((int) setting('mer_customer_token_expiry_hours', 48)),
            $request
        );

        MerCustomerLogger::info('login_success', $customer, $request, 'MER customer logged in successfully.', referenceType: MerCustomer::class, referenceId: (int) $customer->getKey());

        return $this->apiSuccessResponse([
            'customer' => $this->transformCustomer($customer->fresh()),
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Login successful');
    }

    /**
     * Get MER customer profile
     *
     * @authenticated
     */
    public function profile(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        return $this->apiSuccessResponse($this->transformCustomer($customer), 'Customer profile retrieved successfully');
    }

    /**
     * Update MER customer profile
     *
     * @authenticated
     * @bodyParam firstName string required First name. Example: Duy
     * @bodyParam lastName string required Last name. Example: Nguyen
     * @bodyParam phoneNumber string optional Phone number. Example: 0945673399
     * @bodyParam city string optional City. Example: Ha Noi
     * @bodyParam address string optional Address. Example: So 18, Huong Hoa Thuan
     * @bodyParam country string optional Country. Example: Viet Nam
     * @bodyParam zipCode string optional Zip code. Example: 100000
     * @bodyParam avatarUrl string optional Avatar URL. Example: https://example.com/avatar.jpg
     */
    public function updateProfile(MerCustomerProfileRequest $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        try {
            $validated = $request->validated();

            $customer->fill([
                'email' => $validated['email'] ?? $customer->email,
                'first_name' => $validated['firstName'] ?? $customer->first_name,
                'last_name' => $validated['lastName'] ?? $customer->last_name,
                'phone_number' => $validated['phoneNumber'] ?? $customer->phone_number,
                'city' => $validated['city'] ?? $customer->city,
                'address' => $validated['address'] ?? $customer->address,
                'country' => $validated['country'] ?? $customer->country,
                'zip_code' => $validated['zipCode'] ?? $customer->zip_code,
                'avatar_url' => array_key_exists('avatarUrl', $validated) ? $validated['avatarUrl'] : $customer->avatar_url,
            ])->save();

            MerCustomerLogger::info('profile_updated', $customer, $request, 'MER customer updated profile.', referenceType: MerCustomer::class, referenceId: (int) $customer->getKey());

            return $this->apiSuccessResponse([
                'updatedAt' => optional($customer->updated_at)->toIso8601String(),
                'profile' => $this->transformCustomer($customer->fresh()),
            ], 'Profile updated successfully');
        } catch (Throwable $exception) {
            MerCustomerLogger::error('profile_update_failed', $customer, $request, $exception, 'MER customer profile update failed.', referenceType: MerCustomer::class, referenceId: (int) $customer->getKey());

            throw $exception;
        }
    }

    /**
     * Logout MER customer
     *
     * @authenticated
     */
    public function logout(Request $request, MerAccessTokenService $tokenService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $tokenService->revokeCurrentToken($request);

        MerCustomerLogger::info('logout_success', $customer, $request, 'MER customer logged out successfully.', referenceType: MerCustomer::class, referenceId: (int) $customer->getKey());

        return $this->apiSuccessResponse(null, 'Logout successful');
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function transformCustomer(MerCustomer $customer): array
    {
        return [
            'id' => $customer->id,
            'email' => $customer->email,
            'joinedAt' => optional($customer->created_at)->toIso8601String(),
            'firstName' => $customer->first_name,
            'lastName' => $customer->last_name,
            'phoneNumber' => $customer->phone_number,
            'city' => $customer->city,
            'address' => $customer->address,
            'country' => $customer->country,
            'zipCode' => $customer->zip_code,
            'avatarUrl' => $customer->avatar_url,
            'status' => $customer->status,
            'lastLoginAt' => optional($customer->last_login_at)->toIso8601String(),
        ];
    }
}
