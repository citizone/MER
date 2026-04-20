<?php

namespace Botble\Ecommerce\Http\Controllers\API;

use App\Http\Controllers\API\BaseApiController;
use Botble\Ecommerce\Enums\CustomerStatusEnum;
use Botble\Ecommerce\Facades\EcommerceHelper;
use Botble\Ecommerce\Models\Customer;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;

/**
 * @hideFromAPIDocumentation
 */
class CustomerAuthController extends BaseApiController
{
    /**
     * Customer Login
     * 
     * Login customer and create token
     * 
     * @bodyParam email string required Customer email address. Example: customer@test.com
     * @bodyParam password string required Customer password. Example: 123456
     * @unauthenticated
     * 
     * @response 200 {
     *   "success": true,
     *   "message": "Login successful",
     *   "data": {
     *     "customer": {
     *       "id": 1,
     *       "name": "Test Customer",
     *       "email": "customer@test.com",
     *       "status": {
     *         "value": "activated",
     *         "label": "Activated"
     *       }
     *     },
     *     "token": "1|abc123...",
     *     "token_type": "Bearer"
     *   }
     * }
     * 
     * @response 401 {
     *   "success": false,
     *   "message": "Email or password is incorrect"
     * }
     */
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|string',
            'password' => 'required|string',
        ]);

        $credentials = $this->getCredentials($request);
        $customer = $this->findCustomer($credentials);

        if (!$customer || !Hash::check($credentials['password'], $customer->password)) {
            return $this->unauthorizedResponse('Email or password is incorrect');
        }

        if (EcommerceHelper::isEnableEmailVerification() && empty($customer->confirmed_at)) {
            return $this->errorResponse('Email not verified', 422);
        }

        if ($customer->status->getValue() !== CustomerStatusEnum::ACTIVATED) {
            return $this->errorResponse('Account has been locked', 422);
        }

        $token = $customer->createToken('customer-auth')->plainTextToken;
        $this->rememberApiKeyFallbackCustomer($request, $customer);

        return $this->successResponse([
            'customer' => $customer,
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Login successful');
    }

    /**
     * Customer register
     * @unauthenticated
     */
    public function register(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:ec_customers',
            'password' => 'required|string|min:6|confirmed',
            'phone' => 'nullable|string|max:20',
        ]);

        $customer = Customer::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
            'phone' => $request->phone,
            'status' => CustomerStatusEnum::ACTIVATED,
            'confirmed_at' => now(),
        ]);

        $token = $customer->createToken('customer-auth')->plainTextToken;
        $this->rememberApiKeyFallbackCustomer($request, $customer);

        return $this->createdResponse([
            'customer' => $customer,
            'token' => $token,
            'token_type' => 'Bearer',
        ], 'Registration successful');
    }

    /**
     * Get customer profile
     * @authenticated
     */
    public function profile(Request $request): JsonResponse
    {
        return $this->successResponse(
            $request->user('customer'),
            'Customer profile retrieved successfully'
        );
    }

    /**
     * Customer logout
     * @authenticated
     */
    public function logout(Request $request): JsonResponse
    {
        $customer = $request->user('customer');

        if ($token = $customer?->currentAccessToken()) {
            $token->delete();
        }

        $this->forgetApiKeyFallbackCustomer($request);

        return $this->successResponse(null, 'Logout successful');
    }

    protected function rememberApiKeyFallbackCustomer(Request $request, Customer $customer): void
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

        return 'api-key-customer-user:' . sha1($ip . '|' . $userAgent);
    }

    private function getCredentials(Request $request): array
    {
        $loginOption = EcommerceHelper::getLoginOption();
        $username = $request->input('email');

        $usernameKey = match ($loginOption) {
            'phone' => 'phone',
            'email_or_phone' => filter_var($username, FILTER_VALIDATE_EMAIL) ? 'email' : 'phone',
            default => 'email',
        };

        return [
            $usernameKey => $username,
            'password' => $request->input('password'),
        ];
    }

    private function findCustomer(array $credentials): ?Customer
    {
        $field = array_key_first($credentials);
        $value = $credentials[$field];

        return Customer::where($field, $value)->first();
    }
}
