<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Support\MerMediaStorage;
use Botble\Mer\Services\MerCustomerAdminService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
     * @group MER
     * @subgroup Customer Management
 *
     * Admin CRUD API for MER customers (super admin included).
     * @authenticated
 */
class MerCustomerAdminController extends BaseApiController
{
    public function __construct(protected MerCustomerAdminService $customerService)
    {
    }

    public function index(Request $request): JsonResponse
    {
        $search = trim((string) $request->input('search', $request->input('q', '')));
        $sortBy = (string) $request->input('sort_by', 'id');
        $sortDirection = (string) $request->input('sort_direction', $request->input('sort_order', 'desc'));

        $filters = [
            'search' => $search,
            'status' => trim((string) $request->input('status', '')),
            'role' => trim((string) $request->input('role', '')),
            'affiliate_status' => trim((string) $request->input('affiliate_status', '')),
            'sort_by' => $sortBy,
            'sort_direction' => $sortDirection,
        ];

        $customers = $this->customerService->paginate($filters, $this->resolvePerPage($request, 20, 100));

        return $this->apiPaginatedResponse(
            $customers,
            $customers->getCollection()->map(fn (MerCustomer $customer): array => $this->transformCustomer($customer))->values(),
            'Admin customers retrieved successfully',
            [
                'summary' => $this->customerService->stats(),
                'filters' => $this->filterOptions(),
            ]
        );
    }

    public function show(int $id): JsonResponse
    {
        $customer = $this->customerService->findById($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer),
            'Admin customer retrieved successfully'
        );
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255', 'unique:mer_customers,email'],
            'password' => ['required', 'string', 'min:6', 'max:120'],
            'first_name' => ['nullable', 'string', 'max:255'],
            'last_name' => ['nullable', 'string', 'max:255'],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'city' => ['nullable', 'string', 'max:255'],
            'address' => ['nullable', 'string'],
            'country' => ['nullable', 'string', 'max:255'],
            'zip_code' => ['nullable', 'string', 'max:20'],
            'avatar_url' => ['nullable', 'string', 'max:500'],
            'bank_name' => ['nullable', 'string', 'max:255'],
            'bank_account_number' => ['nullable', 'string', 'max:50'],
            'bank_account_holder' => ['nullable', 'string', 'max:255'],
            'status' => ['nullable', 'in:active,inactive'],
            'role' => ['nullable', 'in:customer,affiliate,admin'],
            'referral_code' => ['nullable', 'string', 'max:32', 'unique:mer_customers,referral_code'],
            'affiliate_status' => ['nullable', 'in:inactive,pending,active,rejected'],
            'affiliate_note' => ['nullable', 'string', 'max:1000'],
            'ref' => ['nullable', 'string', 'max:32'],
        ]);

        if (array_key_exists('avatar_url', $validated)) {
            $validated['avatar_url'] = $this->normalizeOptionalMediaPath($validated['avatar_url']);
        }

        $customer = $this->customerService->create($validated);

        return $this->apiSuccessResponse(
            $this->transformCustomer($customer),
            'Admin customer created successfully',
            201
        );
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $customer = $this->customerService->findById($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $validated = $request->validate([
            'email' => ['sometimes', 'required', 'email', 'max:255', 'unique:mer_customers,email,' . $id],
            'password' => ['nullable', 'string', 'min:6', 'max:120'],
            'first_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'last_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'phone_number' => ['sometimes', 'nullable', 'string', 'max:20'],
            'city' => ['sometimes', 'nullable', 'string', 'max:255'],
            'address' => ['sometimes', 'nullable', 'string'],
            'country' => ['sometimes', 'nullable', 'string', 'max:255'],
            'zip_code' => ['sometimes', 'nullable', 'string', 'max:20'],
            'avatar_url' => ['sometimes', 'nullable', 'string', 'max:500'],
            'bank_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'bank_account_number' => ['sometimes', 'nullable', 'string', 'max:50'],
            'bank_account_holder' => ['sometimes', 'nullable', 'string', 'max:255'],
            'status' => ['sometimes', 'nullable', 'in:active,inactive'],
            'role' => ['sometimes', 'nullable', 'in:customer,affiliate,admin'],
            'referral_code' => ['sometimes', 'nullable', 'string', 'max:32', 'unique:mer_customers,referral_code,' . $id],
            'affiliate_status' => ['sometimes', 'nullable', 'in:inactive,pending,active,rejected'],
            'affiliate_note' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'ref' => ['sometimes', 'nullable', 'string', 'max:32'],
        ]);

        if (array_key_exists('avatar_url', $validated)) {
            $validated['avatar_url'] = $this->normalizeOptionalMediaPath($validated['avatar_url']);
        }

        $updated = $this->customerService->update($customer, $validated);

        return $this->apiSuccessResponse(
            $this->transformCustomer($updated),
            'Admin customer updated successfully'
        );
    }

    public function destroy(int $id): JsonResponse
    {
        $customer = $this->customerService->findById($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $this->customerService->delete($customer);

        return $this->apiSuccessResponse(null, 'Admin customer deleted successfully');
    }

    public function bulk(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ids' => ['required', 'array', 'min:1'],
            'ids.*' => ['integer', 'distinct', 'exists:mer_customers,id'],
            'action' => ['required', 'in:delete,activate,deactivate,set_role,set_affiliate_status'],
            'role' => ['nullable', 'in:customer,affiliate,admin'],
            'affiliate_status' => ['nullable', 'in:inactive,pending,active,rejected'],
            'affiliate_note' => ['nullable', 'string', 'max:1000'],
        ]);

        $action = (string) $validated['action'];

        if ($action === 'set_role' && empty($validated['role'])) {
            return $this->apiValidationErrorResponse(['role' => ['role is required for set_role action']]);
        }

        if ($action === 'set_affiliate_status' && empty($validated['affiliate_status'])) {
            return $this->apiValidationErrorResponse(['affiliate_status' => ['affiliate_status is required for set_affiliate_status action']]);
        }

        $affected = $this->customerService->bulk(
            $validated['ids'],
            $action,
            [
                'role' => $validated['role'] ?? null,
                'affiliate_status' => $validated['affiliate_status'] ?? null,
                'affiliate_note' => $validated['affiliate_note'] ?? null,
            ]
        );

        return $this->apiSuccessResponse([
            'affected' => $affected,
            'action' => $action,
        ], 'Admin customer bulk action completed');
    }

    public function stats(): JsonResponse
    {
        return $this->apiSuccessResponse([
            'summary' => $this->customerService->stats(),
        ], 'Admin customer stats retrieved successfully');
    }

    public function options(): JsonResponse
    {
        return $this->apiSuccessResponse([
            'filters' => $this->filterOptions(),
        ], 'Admin customer filter options retrieved successfully');
    }

    protected function filterOptions(): array
    {
        return [
            'statuses' => ['active', 'inactive'],
            'roles' => ['customer', 'affiliate', 'admin'],
            'affiliate_statuses' => ['inactive', 'pending', 'active', 'rejected'],
            'sorts' => ['id', 'email', 'first_name', 'last_name', 'status', 'role', 'affiliate_status', 'orders_count', 'total_spent', 'created_at', 'updated_at'],
            'sort_directions' => ['asc', 'desc'],
        ];
    }

    protected function transformCustomer(MerCustomer $customer): array
    {
        return [
            'id' => (int) $customer->id,
            'email' => (string) $customer->email,
            'first_name' => (string) ($customer->first_name ?? ''),
            'last_name' => (string) ($customer->last_name ?? ''),
            'full_name' => (string) ($customer->full_name ?? ''),
            'phone_number' => (string) ($customer->phone_number ?? ''),
            'city' => (string) ($customer->city ?? ''),
            'address' => (string) ($customer->address ?? ''),
            'country' => (string) ($customer->country ?? ''),
            'zip_code' => (string) ($customer->zip_code ?? ''),
            'avatar_path' => MerMediaStorage::normalizePath($customer->avatar_url),
            'avatar_url' => $this->resolveMediaPublicUrl($customer->avatar_url),
            'bank_name' => (string) ($customer->bank_name ?? ''),
            'bank_account_number' => (string) ($customer->bank_account_number ?? ''),
            'bank_account_holder' => (string) ($customer->bank_account_holder ?? ''),
            'status' => (string) ($customer->status ?? 'inactive'),
            'role' => (string) ($customer->role ?? 'customer'),
            'referral_code' => (string) ($customer->referral_code ?? ''),
            'referral_url' => $customer->referral_code ? url('/?ref=' . $customer->referral_code) : null,
            'affiliate_status' => (string) ($customer->affiliate_status ?? 'inactive'),
            'affiliate_status_label' => (string) ($customer->affiliate_status_label ?? 'Inactive'),
            'affiliate_note' => (string) ($customer->affiliate_note ?? ''),
            'parent_id' => $customer->parent_id ? (int) $customer->parent_id : null,
            'path' => (string) ($customer->path ?? ''),
            'orders_count' => (int) ($customer->orders_count ?? 0),
            'total_spent' => (float) ($customer->total_spent ?? 0),
            'commission_pending_balance' => (float) ($customer->commission_pending_balance ?? 0),
            'commission_balance' => (float) ($customer->commission_balance ?? 0),
            'lifetime_commission_earned' => (float) ($customer->lifetime_commission_earned ?? 0),
            'total_payout_amount' => (float) ($customer->total_payout_amount ?? 0),
            'created_at' => $customer->created_at?->toIso8601String(),
            'updated_at' => $customer->updated_at?->toIso8601String(),
        ];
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
}
