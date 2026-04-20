<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
     * @group MER
     * @subgroup Customers
 */
class CustomerApiController extends BaseApiController
{
    /**
     * Get all customers
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam search string Search by email, name, phone. Example: john
     * @queryParam status string Filter by status. Example: active
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerCustomer::query();

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%");
            });
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($role = trim((string) $request->input('role', ''))) {
            $query->where('role', $role);
        }

        if ($affiliateStatus = trim((string) $request->input('affiliate_status', ''))) {
            $query->where('affiliate_status', $affiliateStatus);
        }

        $customers = $query
            ->latest()
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $customers,
            $customers->getCollection()->map(fn (MerCustomer $customer): array => $this->transformCustomer($customer)),
            'Customers retrieved successfully'
        );
    }

    /**
     * Get customer by ID
     *
     * @urlParam id integer required Customer ID. Example: 33
     */
    public function show(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer),
            'Customer retrieved successfully'
        );
    }

    /**
     * Create new customer
     *
     * @bodyParam email string required Customer email. Example: duy@gmail.com
     * @bodyParam password string required Customer password (min 6 chars). Example: 123456
     * @bodyParam first_name string optional First name. Example: John
     * @bodyParam last_name string optional Last name. Example: Doe
     * @bodyParam phone_number string optional Phone number. Example: 0945673399
     * @bodyParam city string optional City. Example: Hà Nội
     * @bodyParam address string optional Address. Example: Số 18, Ba Đình
     * @bodyParam country string optional Country. Example: Việt Nam
     * @bodyParam zip_code string optional Zip code. Example: 100000
     * @bodyParam avatar_url string optional Avatar URL. Example: https://example.com/avatar.jpg
     * @bodyParam status string optional Status (active/inactive). Example: active
     */
    public function store(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|email|unique:mer_customers,email',
            'password' => 'required|min:6',
            'first_name' => 'nullable|string|max:255',
            'last_name' => 'nullable|string|max:255',
            'phone_number' => 'nullable|string|max:20',
            'city' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'country' => 'nullable|string|max:255',
            'zip_code' => 'nullable|string|max:20',
            'avatar_url' => 'nullable|url',
            'status' => 'nullable|in:active,inactive',
            'role' => 'nullable|in:customer,affiliate,admin',
            'affiliate_status' => 'nullable|in:inactive,pending,active,rejected',
            'affiliate_note' => 'nullable|string|max:1000',
            'ref' => 'nullable|string|max:32',
        ]);

        $validated['password'] = Hash::make($validated['password']);
        $validated['status'] = $validated['status'] ?? 'active';
        $validated['role'] = $validated['role'] ?? 'customer';
        $validated['affiliate_status'] = $validated['affiliate_status'] ?? 'inactive';
        $validated['referral_code'] = null;
        $referralInput = $validated['ref'] ?? null;
        unset($validated['ref']);

        $customer = MerCustomer::query()->create($validated);
        $customer = $affiliateService->ensureReferralCode($customer);

        if ($referralCode = $referralInput) {
            $customer = $affiliateService->assignReferralHierarchy($customer, $referralCode);
        }

        $customer = $this->syncAffiliateState($customer, $validated, $affiliateService);

        MerCustomerActivityLog::log('api_created', $customer->id, 'Customer created via API');

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer),
            'Customer created successfully',
            201
        );
    }

    /**
     * Update customer
     *
     * @urlParam id integer required Customer ID. Example: 33
     * @bodyParam email string optional Customer email. Example: duy@gmail.com
     * @bodyParam password string optional New password (min 6 chars). Example: 123456
     * @bodyParam first_name string optional First name. Example: John
     * @bodyParam last_name string optional Last name. Example: Doe
     * @bodyParam phone_number string optional Phone number. Example: 0945673399
     * @bodyParam city string optional City. Example: Hà Nội
     * @bodyParam address string optional Address. Example: Số 18, Ba Đình
     * @bodyParam country string optional Country. Example: Việt Nam
     * @bodyParam zip_code string optional Zip code. Example: 100000
     * @bodyParam avatar_url string optional Avatar URL. Example: https://example.com/avatar.jpg
     * @bodyParam status string optional Status (active/inactive). Example: active
     */
    public function update(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $validated = $request->validate([
            'email' => 'sometimes|email|unique:mer_customers,email,' . $id,
            'password' => 'sometimes|min:6',
            'first_name' => 'nullable|string|max:255',
            'last_name' => 'nullable|string|max:255',
            'phone_number' => 'nullable|string|max:20',
            'city' => 'nullable|string|max:255',
            'address' => 'nullable|string',
            'country' => 'nullable|string|max:255',
            'zip_code' => 'nullable|string|max:20',
            'avatar_url' => 'nullable|url',
            'status' => 'sometimes|in:active,inactive',
            'role' => 'sometimes|in:customer,affiliate,admin',
            'referral_code' => 'nullable|string|max:32|unique:mer_customers,referral_code,' . $id,
            'affiliate_status' => 'sometimes|in:inactive,pending,active,rejected',
            'affiliate_note' => 'nullable|string|max:1000',
            'ref' => 'nullable|string|max:32',
        ]);

        if (isset($validated['password'])) {
            $validated['password'] = Hash::make($validated['password']);
        }

        if (array_key_exists('referral_code', $validated)) {
            $validated['referral_code'] = ! empty($validated['referral_code']) ? Str::upper($validated['referral_code']) : null;
        }

        $referralInput = $validated['ref'] ?? null;
        unset($validated['ref']);

        $customer->update($validated);
        $customer = $affiliateService->ensureReferralCode($customer);

        if ($referralCode = $referralInput) {
            $customer = $affiliateService->assignReferralHierarchy($customer, $referralCode);
        }

        $customer = $this->syncAffiliateState($customer, $validated, $affiliateService);

        MerCustomerActivityLog::log('api_updated', $customer->id, 'Customer updated via API');

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer->fresh()),
            'Customer updated successfully'
        );
    }

    /**
     * Delete customer
     *
     * @urlParam id integer required Customer ID. Example: 33
     */
    public function destroy(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        MerCustomerActivityLog::log('api_deleted', $customer->id, 'Customer deleted via API');
        $customer->delete();

        return $this->apiSuccessResponse(null, 'Customer deleted successfully');
    }

    protected function transformCustomer(MerCustomer $customer): array
    {
        return [
            'id' => (int) $customer->id,
            'email' => (string) $customer->email,
            'first_name' => (string) ($customer->first_name ?? ''),
            'last_name' => (string) ($customer->last_name ?? ''),
            'full_name' => (string) $customer->full_name,
            'phone_number' => (string) ($customer->phone_number ?? ''),
            'city' => (string) ($customer->city ?? ''),
            'address' => (string) ($customer->address ?? ''),
            'country' => (string) ($customer->country ?? ''),
            'zip_code' => (string) ($customer->zip_code ?? ''),
            'avatar_url' => $customer->avatar_url,
            'bank_name' => (string) ($customer->bank_name ?? ''),
            'bank_account_number' => (string) ($customer->bank_account_number ?? ''),
            'bank_account_holder' => (string) ($customer->bank_account_holder ?? ''),
            'status' => (string) ($customer->status ?? ''),
            'role' => (string) ($customer->role ?? 'customer'),
            'referral_code' => (string) ($customer->referral_code ?? ''),
            'referral_url' => $customer->referral_code ? url('/?ref=' . $customer->referral_code) : null,
            'affiliate_status' => (string) ($customer->affiliate_status ?? 'inactive'),
            'affiliate_status_label' => (string) ($customer->affiliate_status_label ?? 'Inactive'),
            'affiliate_note' => (string) ($customer->affiliate_note ?? ''),
            'parent_id' => $customer->parent_id ? (int) $customer->parent_id : null,
            'path' => (string) ($customer->path ?? ''),
            'commission_pending_balance' => (float) ($customer->commission_pending_balance ?? 0),
            'commission_balance' => (float) ($customer->commission_balance ?? 0),
            'lifetime_commission_earned' => (float) ($customer->lifetime_commission_earned ?? 0),
            'total_payout_amount' => (float) ($customer->total_payout_amount ?? 0),
            'created_at' => $customer->created_at?->toIso8601String(),
            'updated_at' => $customer->updated_at?->toIso8601String(),
        ];
    }

    protected function syncAffiliateState(MerCustomer $customer, array $payload, AffiliateService $affiliateService): MerCustomer
    {
        $status = $payload['affiliate_status'] ?? $customer->affiliate_status ?? 'inactive';
        $role = $payload['role'] ?? $customer->role ?? 'customer';
        $note = $payload['affiliate_note'] ?? null;

        if ($status === 'active' || ($role === 'affiliate' && $status !== 'rejected')) {
            return $affiliateService->approveAffiliate($customer, $note);
        }

        if ($status === 'pending') {
            return $affiliateService->submitAffiliateApplication($customer, $note);
        }

        if ($status === 'rejected') {
            return $affiliateService->rejectAffiliate($customer, $note);
        }

        return $affiliateService->deactivateAffiliate($customer, $note);
    }
}
