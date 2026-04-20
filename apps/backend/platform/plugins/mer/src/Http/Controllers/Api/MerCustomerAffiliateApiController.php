<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Illuminate\Database\Eloquent\Builder;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;

/**
     * @group MER
     * @subgroup Affiliate Customer
 */
class MerCustomerAffiliateApiController extends BaseApiController
{
    /**
     * Submit affiliate application
     *
     * @authenticated
     * @bodyParam note string optional Optional note for admin review.
     * @bodyParam referral_code string optional Referrer affiliate code. Must belong to an active affiliate account. Example: AFFR000123MER
     */
    public function apply(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $validated = $request->validate([
            'note' => 'nullable|string|max:1000',
            'referral_code' => 'nullable|string|max:32',
        ]);

        $referralCode = $this->normalizeReferralCodeInput($validated['referral_code'] ?? null);
        $referrer = null;

        if (! $referralCode && ! $customer->parent_id) {
            return $this->apiValidationErrorResponse([
                'referral_code' => ['Referral code is required before submitting affiliate application.'],
            ]);
        }

        if ($referralCode) {
            $referrerValidation = $this->validateAffiliateReferrer($customer, $referralCode, $affiliateService);

            if ($referrerValidation instanceof JsonResponse) {
                return $referrerValidation;
            }

            $referrer = $referrerValidation;
        }

        $customer = $affiliateService->submitAffiliateApplication($customer, $validated['note'] ?? null);

        if ($referrer instanceof MerCustomer && ! $customer->parent_id) {
            $customer = $affiliateService->assignReferralHierarchy($customer, $referralCode);
        }

        return $this->apiSuccessResponse($this->transformAffiliateProfile($customer), 'Affiliate application submitted successfully');
    }

    /**
     * Get affiliate dashboard (customer)
     *
     * @authenticated
     */
    public function dashboard(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $customer = $affiliateService->ensureReferralCode($customer);
        $downlineQuery = $affiliateService->downlineQuery($customer);

        return $this->apiSuccessResponse([
            'profile' => $this->transformAffiliateProfile($customer),
            'overview' => [
                'downline_count' => (clone $downlineQuery)->count(),
                'pending_commissions' => (float) $customer->commission_pending_balance,
                'available_balance' => (float) $customer->commission_balance,
                'lifetime_commission' => (float) $customer->lifetime_commission_earned,
                'total_payouts' => (float) $customer->total_payout_amount,
                'total_links' => $customer->affiliateLinks()->count(),
                'active_links' => $customer->affiliateLinks()->where('is_active', true)->count(),
                'total_commissions' => $customer->affiliateCommissions()->count(),
                'paid_payouts' => $customer->affiliatePayouts()->where('status', 'paid')->count(),
            ],
        ], 'Affiliate dashboard retrieved successfully');
    }

    /**
     * Get downline network
     *
     * @authenticated
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam level integer optional Filter by level distance from current customer. Example: 1
     */
    public function network(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $query = $affiliateService->downlineQuery($customer)->latest('created_at');

        if ($level = (int) $request->input('level')) {
            $query->whereRaw('((LENGTH(path) - LENGTH(REPLACE(path, "|", ""))) / 2) - ((LENGTH(?) - LENGTH(REPLACE(?, "|", ""))) / 2) = ?', [$customer->path ?: '', $customer->path ?: '', $level]);
        }

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(function (MerCustomer $item) use ($affiliateService, $customer): array {
                $distance = max(1, count($affiliateService->parsePathSegments((string) $item->path)) - count($affiliateService->parsePathSegments((string) $customer->path)));

                return [
                    'id' => (int) $item->id,
                    'full_name' => $item->full_name,
                    'affiliate_status' => $item->affiliate_status,
                    'level_distance' => $distance,
                    'joined_at' => $item->created_at?->toIso8601String(),
                    'commission_balance' => (float) $item->commission_balance,
                    'lifetime_commission_earned' => (float) $item->lifetime_commission_earned,
                ];
            }),
            'Downline network retrieved successfully'
        );
    }

    /**
     * Get downline network tree (customer)
     *
     * @authenticated
     * @queryParam depth integer optional Max depth level from current affiliate (1-25). Example: 5
     * @queryParam search string optional Search by name, email, referral code. Example: nguyen
     * @queryParam target_id integer optional Target customer ID to return lineage from current affiliate to target. Example: 66
     */
    public function networkTree(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $depth = min(25, max(1, (int) $request->input('depth', 5)));
        $search = trim((string) $request->input('search', ''));
        $targetId = (int) $request->input('target_id', 0);
        $rootPath = (string) ($customer->path ?: '');
        $rootDepth = count($affiliateService->parsePathSegments($rootPath));

        $query = $affiliateService->downlineQuery($customer)->latest('created_at');

        $query->whereRaw(
            '((LENGTH(path) - LENGTH(REPLACE(path, "|", ""))) / 2) - ((LENGTH(?) - LENGTH(REPLACE(?, "|", ""))) / 2) <= ?',
            [$rootPath, $rootPath, $depth]
        );

        if ($search !== '') {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('email', 'like', '%' . $search . '%')
                    ->orWhere('first_name', 'like', '%' . $search . '%')
                    ->orWhere('last_name', 'like', '%' . $search . '%')
                    ->orWhere('referral_code', 'like', '%' . $search . '%');
            });
        }

        $nodes = $query
            ->limit(2000)
            ->get(['id', 'parent_id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status', 'role', 'path', 'created_at']);

        $lineage = [];

        if ($targetId > 0) {
            $target = $targetId === (int) $customer->id
                ? $customer
                : $affiliateService->downlineQuery($customer)->where('id', $targetId)->first();

            if ($target) {
                $lineage = $this->buildLineageForRoot($customer, $target, $affiliateService);
            }
        }

        return $this->apiSuccessResponse([
            'root' => $this->transformAffiliateProfile($customer),
            'summary' => [
                'depth' => $depth,
                'total_nodes' => $nodes->count(),
            ],
            'nodes' => $nodes->map(
                fn (MerCustomer $item): array => $this->mapNetworkNode($item, $affiliateService, $rootDepth)
            )->values()->all(),
            'lineage' => $lineage,
        ], 'Downline network tree retrieved successfully');
    }

    /**
     * Get upline chain of authenticated customer
     *
     * @authenticated
     */
    public function upline(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $ancestorIds = $affiliateService->parsePathSegments((string) ($customer->path ?: ''));
        $ancestorIds = array_values(array_unique(array_filter(array_map('intval', $ancestorIds), fn (int $id): bool => $id > 0)));

        $ancestors = MerCustomer::query()
            ->whereIn('id', $ancestorIds)
            ->get([
                'id',
                'parent_id',
                'first_name',
                'last_name',
                'email',
                'referral_code',
                'affiliate_status',
                'role',
                'created_at',
            ])
            ->keyBy('id');

        $directParentId = $customer->parent_id ? (int) $customer->parent_id : null;
        $totalUpline = count($ancestorIds);

        $uplineRows = collect($ancestorIds)
            ->map(function (int $ancestorId, int $index) use ($ancestors, $directParentId, $totalUpline): ?array {
                /** @var MerCustomer|null $ancestor */
                $ancestor = $ancestors->get($ancestorId);

                if (! $ancestor) {
                    return null;
                }

                $fullName = trim((string) ($ancestor->full_name ?: ''));

                if ($fullName === '') {
                    $fullName = trim(implode(' ', array_filter([
                        (string) ($ancestor->first_name ?: ''),
                        (string) ($ancestor->last_name ?: ''),
                    ])));
                }

                return [
                    'id' => (int) $ancestor->id,
                    'parent_id' => $ancestor->parent_id ? (int) $ancestor->parent_id : null,
                    'full_name' => $fullName,
                    'email' => (string) ($ancestor->email ?: ''),
                    'referral_code' => (string) ($ancestor->referral_code ?: ''),
                    'role' => (string) ($ancestor->role ?: ''),
                    'affiliate_status' => (string) ($ancestor->affiliate_status ?: ''),
                    'affiliate_status_label' => (string) ($ancestor->affiliate_status_label ?: ''),
                    'level_from_top' => $index + 1,
                    'level_from_current' => $totalUpline - $index,
                    'is_direct_parent' => $directParentId !== null && (int) $ancestor->id === $directParentId,
                    'joined_at' => $ancestor->created_at?->toIso8601String(),
                ];
            })
            ->filter()
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'current' => [
                'id' => (int) $customer->id,
                'full_name' => (string) ($customer->full_name ?: ''),
                'email' => (string) ($customer->email ?: ''),
                'role' => (string) ($customer->role ?: ''),
                'affiliate_status' => (string) ($customer->affiliate_status ?: ''),
                'affiliate_status_label' => (string) ($customer->affiliate_status_label ?: ''),
                'parent_id' => $directParentId,
                'path' => (string) ($customer->path ?: ''),
            ],
            'summary' => [
                'total_upline' => count($uplineRows),
                'direct_parent_id' => $directParentId,
            ],
            'upline' => $uplineRows,
        ], 'Affiliate upline retrieved successfully');
    }

    /**
     * List affiliate links of authenticated customer
     *
     * @authenticated
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     */
    public function links(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $paginator = $customer->affiliateLinks()
            ->latest()
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliateLink $link): array => $this->transformLink($link)),
            'Affiliate links retrieved successfully'
        );
    }

    /**
     * Create affiliate link (customer)
     *
     * @authenticated
     * @bodyParam name string required Link name. Example: Summer campaign
     * @bodyParam slug string optional Custom slug. Example: summer-campaign
     * @bodyParam destination_url string optional Destination URL. Example: ${APP_URL}/products/serum
     * @bodyParam coupon_code string optional Coupon code attached to this link. Example: SUMMER10
     * @bodyParam is_active boolean optional Active status. Example: true
     */
    public function storeLink(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'destination_url' => 'nullable|url|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'is_active' => 'nullable|boolean',
        ]);

        $link = $affiliateService->createLink($customer, $validated);

        return $this->apiSuccessResponse($this->transformLink($link), 'Affiliate link created successfully', 201);
    }

    /**
     * Get affiliate link detail (customer)
     *
     * @authenticated
     * @urlParam id integer required Affiliate link ID. Example: 69
     */
    public function link(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $link = $customer->affiliateLinks()->find($id);

        if (! $link) {
            return $this->apiNotFoundResponse('Affiliate link not found');
        }

        return $this->apiSuccessResponse($this->transformLink($link), 'Affiliate link retrieved successfully');
    }

    /**
     * Update affiliate link (customer)
     *
     * @authenticated
     * @urlParam id integer required Affiliate link ID. Example: 69
     * @bodyParam name string optional Link name. Example: Campaign A
     * @bodyParam slug string optional Custom slug. Example: campaign-a
     * @bodyParam destination_url string optional Destination URL.
     * @bodyParam coupon_code string optional Coupon code. Example: AFF15
     * @bodyParam is_active boolean optional Active status. Example: false
     */
    public function updateLink(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $link = $customer->affiliateLinks()->find($id);

        if (! $link) {
            return $this->apiNotFoundResponse('Affiliate link not found');
        }

        $validated = $request->validate([
            'name' => 'sometimes|string|max:255',
            'slug' => 'nullable|string|max:255',
            'destination_url' => 'nullable|url|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'is_active' => 'nullable|boolean',
        ]);

        $link->update($validated);

        return $this->apiSuccessResponse($this->transformLink($link->fresh()), 'Affiliate link updated successfully');
    }

    /**
     * Delete affiliate link (customer)
     *
     * @authenticated
     * @urlParam id integer required Affiliate link ID. Example: 69
     */
    public function destroyLink(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $link = $customer->affiliateLinks()->find($id);

        if (! $link) {
            return $this->apiNotFoundResponse('Affiliate link not found');
        }

        if ((bool) data_get($link->metadata, 'system', false)) {
            return $this->apiErrorResponse('Default affiliate link cannot be deleted.', 422);
        }

        $link->delete();

        return $this->apiSuccessResponse(null, 'Affiliate link deleted successfully');
    }

    /**
     * List customer commissions
     *
     * @authenticated
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Commission status filter (pending, approved, canceled). Example: pending
     * @queryParam commission_type string optional Commission type filter (direct, indirect). Example: direct
     */
    public function commissions(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $validator = Validator::make($request->all(), [
            'status' => 'nullable|in:pending,approved,canceled',
            'commission_type' => 'nullable|in:direct,indirect',
        ], [
            'status.in' => 'Tham số status chỉ chấp nhận: pending, approved, canceled.',
            'commission_type.in' => 'Tham số commission_type chỉ chấp nhận: direct, indirect.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số lọc commission không hợp lệ.');
        }

        $downlineBuyerIdsQuery = $affiliateService
            ->downlineQuery($customer)
            ->select('id');

        // Auto-heal commission records for completed+paid orders that were never synced
        // (or were previously marked not_applicable by older rules).
        $ordersNeedingSync = MerOrder::query()
            ->where(function (Builder $builder) use ($customer, $downlineBuyerIdsQuery): void {
                $builder
                    ->where('customer_id', (int) $customer->getKey())
                    ->orWhere('affiliate_referrer_id', (int) $customer->getKey())
                    ->orWhereIn('customer_id', clone $downlineBuyerIdsQuery);
            })
            ->where('status', 'completed')
            ->where('payment_status', 'paid')
            ->where(function (Builder $builder): void {
                $builder
                    ->whereNull('commission_synced_at')
                    ->orWhere('commission_status', 'not_applicable');
            })
            ->latest('id')
            ->limit(200)
            ->get();

        foreach ($ordersNeedingSync as $order) {
            if (! $order instanceof MerOrder) {
                continue;
            }

            $affiliateService->syncCommissionsForOrder($order);
        }

        $query = MerAffiliateCommission::query()
            ->with(['order.affiliateLink', 'order.affiliateReferrer', 'buyer', 'beneficiary', 'affiliateLink'])
            ->where('beneficiary_id', (int) $customer->getKey())
            ->latest();

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($commissionType = trim((string) $request->input('commission_type', ''))) {
            $this->applyCommissionTypeFilter($query, $commissionType);
        }

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliateCommission $commission): array => $this->transformCommission($commission)),
            'Affiliate commissions retrieved successfully'
        );
    }

    /**
     * List customer payout requests
     *
     * @authenticated
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Payout status filter (pending, approved, paid, rejected). Example: pending
     */
    public function payouts(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $query = $customer->affiliatePayouts()->with('customer')->latest();

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliatePayout $payout): array => $this->transformPayout($payout)),
            'Affiliate payouts retrieved successfully'
        );
    }

    /**
     * Get payout detail (customer)
     *
     * @authenticated
     * @urlParam id integer required Payout ID. Example: 11
     */
    public function payout(Request $request, int $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $payout = $customer->affiliatePayouts()->with('customer')->find($id);

        if (! $payout) {
            return $this->apiNotFoundResponse('Affiliate payout not found');
        }

        return $this->apiSuccessResponse($this->transformPayout($payout), 'Affiliate payout retrieved successfully');
    }

    /**
     * Create payout request
     *
     * @authenticated
     * @bodyParam amount number required Requested payout amount. Example: 100000
     * @bodyParam payment_method string optional Payment method. Example: bank_transfer
     * @bodyParam note string optional Optional note. Example: Weekly payout request
     */
    public function createPayout(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        $validated = $request->validate([
            'amount' => 'required|numeric|min:1',
            'payment_method' => 'nullable|string|max:50',
            'note' => 'nullable|string|max:1000',
        ]);

        $payout = $affiliateService->createPayout($customer, $validated);
        $payout->loadMissing('customer');

        return $this->apiSuccessResponse($this->transformPayout($payout), 'Affiliate payout request created successfully', 201);
    }

    /**
     * Get affiliate settings for authenticated customer
     *
     * @authenticated
     */
    public function settings(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        return $this->apiSuccessResponse([
            'program' => $affiliateService->getProgramSettings(),
            'profile' => $this->transformAffiliateProfile($customer),
            'bank_account' => [
                'bank_name' => $customer->bank_name,
                'bank_account_number' => $customer->bank_account_number,
                'bank_account_holder' => $customer->bank_account_holder,
            ],
        ], 'Affiliate settings retrieved successfully');
    }

    /**
     * List affiliate applications (MER admin through customer token)
     *
     * @authenticated
     */
    public function applications(
        Request $request,
        AffiliateService $affiliateService,
        MerAffiliateApiController $affiliateApiController
    ): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (strtolower((string) $customer->role) === 'admin') {
            return $affiliateApiController->applications($request);
        }

        $accessCheck = $this->ensureAffiliateFeatureAccess($request, $affiliateService);

        if ($accessCheck instanceof JsonResponse) {
            return $accessCheck;
        }

        $query = $affiliateService->downlineQuery($customer);

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('affiliate_status', $status);
        }

        if ($role = trim((string) $request->input('role', ''))) {
            $query->where('role', $role);
        }

        if ($customerStatus = trim((string) $request->input('customer_status', ''))) {
            $query->where('status', $customerStatus);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('phone_number', 'like', "%{$search}%")
                    ->orWhere('referral_code', 'like', "%{$search}%");
            });
        }

        $sortBy = trim((string) $request->input('sort_by', 'updated_at'));
        $sortDirection = $this->resolveSortDirection($request, 'desc');
        $allowedSorts = [
            'id',
            'created_at',
            'updated_at',
            'email',
            'first_name',
            'last_name',
            'affiliate_status',
            'affiliate_requested_at',
            'affiliate_approved_at',
            'commission_balance',
            'lifetime_commission_earned',
        ];

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'updated_at';
        }

        $query->orderBy($sortBy, $sortDirection)->orderByDesc('id');

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(
                fn (MerCustomer $item): array => $this->transformAffiliateApplication($item)
            ),
            'Affiliate applications retrieved successfully'
        );
    }

    /**
     * Get affiliate reports (MER admin through customer token)
     *
     * @authenticated
     */
    public function reports(
        Request $request,
        AffiliateService $affiliateService,
        MerAffiliateApiController $affiliateApiController
    ): JsonResponse {
        $accessCheck = $this->ensureAffiliateFeatureAccess($request, $affiliateService);

        if ($accessCheck instanceof JsonResponse) {
            return $accessCheck;
        }

        return $affiliateApiController->reports($request, $affiliateService);
    }

    /**
     * List affiliate rates (MER admin through customer token)
     *
     * @authenticated
     */
    public function rates(Request $request, MerAffiliateApiController $affiliateApiController): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! in_array(strtolower((string) $customer->role), ['affiliate', 'admin'], true)) {
            return $this->apiErrorResponse(
                'Only MER affiliate/admin can access this endpoint.',
                403,
                null,
                ['error_code' => 'MER_AFFILIATE_REQUIRED']
            );
        }

        return $affiliateApiController->rates($request);
    }

    /**
     * Update affiliate settings (MER admin through customer token)
     *
     * @authenticated
     */
    public function updateSettings(
        Request $request,
        AffiliateService $affiliateService,
        MerAffiliateApiController $affiliateApiController
    ): JsonResponse {
        $accessCheck = $this->ensureAffiliateAdminAccess($request);

        if ($accessCheck instanceof JsonResponse) {
            return $accessCheck;
        }

        if (! $request->has('minimum_order_amount_for_commission')) {
            $currentProgram = $affiliateService->getProgramSettings();

            $request->merge([
                'minimum_order_amount_for_commission' => (float) (
                    $currentProgram['minimum_order_amount_for_commission']
                    ?? AffiliateService::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION
                ),
            ]);
        }

        return $affiliateApiController->updateSettings($request, $affiliateService);
    }

    protected function ensureAffiliateAdminAccess(Request $request): MerCustomer|JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (strtolower((string) $customer->role) !== 'admin') {
            return $this->apiErrorResponse(
                'Only MER admin can access this endpoint.',
                403,
                null,
                ['error_code' => 'MER_ADMIN_REQUIRED']
            );
        }

        return $customer;
    }

    protected function ensureAffiliateFeatureAccess(Request $request, AffiliateService $affiliateService): MerCustomer|JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        if (! $affiliateService->canUseAffiliateFeatures($customer)) {
            return $this->apiErrorResponse('Affiliate feature is not active for this account.', 403);
        }

        return $customer;
    }

    protected function resolveSortDirection(Request $request, string $default = 'desc'): string
    {
        $raw = trim((string) $request->input('sort_direction', $request->input('sort_order', $default)));
        $normalized = strtolower($raw);

        return in_array($normalized, ['asc', 'desc'], true) ? $normalized : $default;
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function normalizeReferralCodeInput(?string $input): ?string
    {
        $code = strtoupper(trim((string) $input));

        return $code !== '' ? $code : null;
    }

    protected function validateAffiliateReferrer(MerCustomer $customer, string $referralCode, AffiliateService $affiliateService): MerCustomer|JsonResponse
    {
        $referrer = $affiliateService->resolveReferrer($referralCode);

        if (! $referrer) {
            return $this->apiValidationErrorResponse([
                'referral_code' => ['Referral code is invalid or does not exist.'],
            ]);
        }

        if ((int) $referrer->getKey() === (int) $customer->getKey()) {
            return $this->apiValidationErrorResponse([
                'referral_code' => ['You cannot use your own referral code.'],
            ]);
        }

        $currentParentId = (int) ($customer->parent_id ?? 0);

        if ($currentParentId > 0 && $currentParentId !== (int) $referrer->getKey()) {
            return $this->apiValidationErrorResponse([
                'referral_code' => ['Customer is already linked to a different referrer.'],
            ]);
        }

        if (! $affiliateService->canUseAffiliateFeatures($referrer)) {
            return $this->apiValidationErrorResponse([
                'referral_code' => ['Referrer account is not an active affiliate.'],
            ]);
        }

        return $referrer;
    }

    protected function transformAffiliateProfile(MerCustomer $customer): array
    {
        $affiliateLevel = $this->resolveAffiliateLevel($customer);
        $affiliateLevelNumber = $this->resolveAffiliateLevelNumber($customer);

        return [
            'id' => (int) $customer->id,
            'email' => $customer->email,
            'full_name' => $customer->full_name,
            'role' => $customer->role,
            'status' => $customer->status,
            'referral_code' => $customer->referral_code,
            'referral_url' => $customer->referral_code ? url('/?ref=' . $customer->referral_code) : null,
            'affiliate_status' => $customer->affiliate_status,
            'affiliate_status_label' => $customer->affiliate_status_label,
            'affiliate_level' => $affiliateLevel,
            'affiliateLevel' => $affiliateLevel,
            'affiliate_level_number' => $affiliateLevelNumber,
            'affiliateLevelNumber' => $affiliateLevelNumber,
            'affiliate_note' => $customer->affiliate_note,
            'is_affiliate_active' => (bool) $customer->is_affiliate_active,
            'commission_pending_balance' => (float) $customer->commission_pending_balance,
            'commission_balance' => (float) $customer->commission_balance,
            'lifetime_commission_earned' => (float) $customer->lifetime_commission_earned,
            'total_payout_amount' => (float) $customer->total_payout_amount,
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

    protected function transformAffiliateApplication(MerCustomer $customer): array
    {
        return [
            'id' => (int) $customer->id,
            'email' => $customer->email,
            'first_name' => $customer->first_name,
            'last_name' => $customer->last_name,
            'full_name' => $customer->full_name,
            'phone_number' => $customer->phone_number,
            'role' => $customer->role,
            'status' => $customer->status,
            'referral_code' => $customer->referral_code,
            'affiliate_status' => $customer->affiliate_status,
            'affiliate_status_label' => $customer->affiliate_status_label,
            'affiliate_note' => $customer->affiliate_note,
            'parent_id' => $customer->parent_id ? (int) $customer->parent_id : null,
            'commission_pending_balance' => (float) $customer->commission_pending_balance,
            'commission_balance' => (float) $customer->commission_balance,
            'lifetime_commission_earned' => (float) $customer->lifetime_commission_earned,
            'total_payout_amount' => (float) $customer->total_payout_amount,
            'affiliate_requested_at' => $customer->affiliate_requested_at?->toIso8601String(),
            'affiliate_approved_at' => $customer->affiliate_approved_at?->toIso8601String(),
            'affiliate_rejected_at' => $customer->affiliate_rejected_at?->toIso8601String(),
        ];
    }

    protected function transformLink(MerAffiliateLink $link): array
    {
        return [
            'id' => (int) $link->id,
            'name' => $link->name,
            'referral_code' => $link->referral_code,
            'slug' => $link->slug,
            'short_code' => $link->short_code,
            'destination_url' => $link->destination_url,
            'coupon_code' => $link->coupon_code,
            'is_active' => (bool) $link->is_active,
            'clicks' => (int) $link->clicks,
            'conversions' => (int) $link->conversions,
            'last_clicked_at' => $link->last_clicked_at?->toIso8601String(),
            'created_at' => $link->created_at?->toIso8601String(),
            'updated_at' => $link->updated_at?->toIso8601String(),
        ];
    }

    protected function transformCommission(MerAffiliateCommission $commission): array
    {
        return [
            'id' => (int) $commission->id,
            'order' => $commission->order ? [
                'id' => (int) $commission->order->id,
                'order_code' => $commission->order->order_code,
                'total' => (float) $commission->order->total,
                'status' => $commission->order->status,
                'payment_status' => $commission->order->payment_status,
                'referral_code' => (string) ($commission->order->referral_code ?: ''),
                'effective_referral_code' => (string) ($this->resolveOrderEffectiveReferralCode($commission->order) ?: ''),
                'affiliate_referrer_id' => $commission->order->affiliate_referrer_id ? (int) $commission->order->affiliate_referrer_id : null,
            ] : null,
            'buyer' => $commission->buyer ? [
                'id' => (int) $commission->buyer->id,
                'full_name' => $commission->buyer->full_name,
                'email' => $commission->buyer->email,
            ] : null,
            'beneficiary' => $commission->beneficiary ? [
                'id' => (int) $commission->beneficiary->id,
                'full_name' => $commission->beneficiary->full_name,
                'email' => $commission->beneficiary->email,
            ] : null,
            'affiliate_link' => $commission->affiliateLink ? [
                'id' => (int) $commission->affiliateLink->id,
                'name' => $commission->affiliateLink->name,
                'short_code' => $commission->affiliateLink->short_code,
            ] : null,
            'level_distance' => (int) $commission->level_distance,
            'commission_type' => $this->resolveCommissionType($commission),
            'percentage' => (float) $commission->percentage,
            'base_amount' => (float) $commission->base_amount,
            'commission_amount' => (float) $commission->commission_amount,
            'status' => $commission->status,
            'notes' => $commission->notes,
            'approved_at' => $commission->approved_at?->toIso8601String(),
            'canceled_at' => $commission->canceled_at?->toIso8601String(),
            'created_at' => $commission->created_at?->toIso8601String(),
            'updated_at' => $commission->updated_at?->toIso8601String(),
        ];
    }

    protected function transformPayout(MerAffiliatePayout $payout): array
    {
        return [
            'id' => (int) $payout->id,
            'customer' => $payout->customer ? [
                'id' => (int) $payout->customer->id,
                'email' => $payout->customer->email,
                'full_name' => $payout->customer->full_name,
                'commission_balance' => (float) $payout->customer->commission_balance,
            ] : null,
            'amount' => (float) $payout->amount,
            'payment_method' => $payout->payment_method,
            'account_snapshot' => $payout->account_snapshot,
            'status' => $payout->status,
            'note' => $payout->note,
            'reviewed_by' => $payout->reviewed_by,
            'reviewed_at' => $payout->reviewed_at?->toIso8601String(),
            'paid_at' => $payout->paid_at?->toIso8601String(),
            'created_at' => $payout->created_at?->toIso8601String(),
            'updated_at' => $payout->updated_at?->toIso8601String(),
        ];
    }

    protected function mapNetworkNode(MerCustomer $item, AffiliateService $affiliateService, int $rootDepth): array
    {
        $itemDepth = count($affiliateService->parsePathSegments((string) $item->path));
        $distance = max(0, $itemDepth - $rootDepth);

        return [
            'id' => (int) $item->id,
            'parent_id' => $item->parent_id ? (int) $item->parent_id : null,
            'full_name' => (string) ($item->full_name ?: ''),
            'email' => (string) ($item->email ?: ''),
            'referral_code' => (string) ($item->referral_code ?: ''),
            'role' => (string) ($item->role ?: ''),
            'affiliate_status' => (string) ($item->affiliate_status ?: ''),
            'level_distance' => $distance,
            'joined_at' => $item->created_at?->toIso8601String(),
        ];
    }

    protected function buildLineageForRoot(MerCustomer $root, MerCustomer $target, AffiliateService $affiliateService): array
    {
        if ((int) $target->id === (int) $root->id) {
            return [$this->mapNetworkNode($root, $affiliateService, count($affiliateService->parsePathSegments((string) $root->path)))];
        }

        $pathIds = $affiliateService->parsePathSegments((string) $target->path);
        $pathIds[] = (int) $target->id;
        $pathIds = array_values(array_unique(array_filter($pathIds)));

        $rootIndex = array_search((int) $root->id, $pathIds, true);

        if ($rootIndex === false) {
            return [];
        }

        $lineageIds = array_slice($pathIds, $rootIndex);
        $customers = MerCustomer::query()
            ->whereIn('id', $lineageIds)
            ->get(['id', 'parent_id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status', 'role', 'path', 'created_at'])
            ->keyBy('id');
        $rootDepth = count($affiliateService->parsePathSegments((string) $root->path));

        return collect($lineageIds)
            ->map(function (int $id) use ($customers, $affiliateService, $rootDepth): ?array {
                $member = $customers->get($id);

                if (! $member) {
                    return null;
                }

                return $this->mapNetworkNode($member, $affiliateService, $rootDepth);
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function resolveCommissionType(MerAffiliateCommission $commission): string
    {
        if ((int) $commission->level_distance === 1) {
            return AffiliateService::COMMISSION_TYPE_DIRECT;
        }

        $commissionType = trim((string) $commission->getAttribute('commission_type'));

        if (in_array($commissionType, [AffiliateService::COMMISSION_TYPE_DIRECT, AffiliateService::COMMISSION_TYPE_INDIRECT], true)) {
            return $commissionType;
        }

        return AffiliateService::COMMISSION_TYPE_INDIRECT;
    }

    protected function applyCommissionTypeFilter($query, string $commissionType): void
    {
        if ($this->supportsCommissionTypeColumn()) {
            if ($commissionType === AffiliateService::COMMISSION_TYPE_DIRECT) {
                $query->where(function ($builder): void {
                    $builder
                        ->where('commission_type', AffiliateService::COMMISSION_TYPE_DIRECT)
                        ->orWhere('level_distance', 1);
                });

                return;
            }

            if ($commissionType === AffiliateService::COMMISSION_TYPE_INDIRECT) {
                $query->where(function ($builder): void {
                    $builder->where(function ($typed): void {
                        $typed
                            ->where('commission_type', AffiliateService::COMMISSION_TYPE_INDIRECT)
                            ->where('level_distance', '>', 1);
                    })->orWhere(function ($fallback): void {
                        $fallback
                            ->whereNull('commission_type')
                            ->where('level_distance', '>', 1);
                    });
                });
            }

            return;
        }

        if ($commissionType === AffiliateService::COMMISSION_TYPE_DIRECT) {
            $query->where('level_distance', 1);

            return;
        }

        if ($commissionType === AffiliateService::COMMISSION_TYPE_INDIRECT) {
            $query->where('level_distance', '>', 1);
        }
    }

    protected function supportsCommissionTypeColumn(): bool
    {
        return Schema::hasColumn('mer_affiliate_commissions', 'commission_type');
    }

    protected function resolveOrderEffectiveReferralCode($order): ?string
    {
        if (! $order) {
            return null;
        }

        $order->loadMissing(['affiliateLink:id,referral_code,short_code', 'affiliateReferrer:id,referral_code']);

        $candidate = trim((string) $order->referral_code);

        if ($candidate !== '') {
            return strtoupper($candidate);
        }

        if ($order->affiliateLink) {
            $candidate = trim((string) ($order->affiliateLink->referral_code ?: $order->affiliateLink->short_code));

            if ($candidate !== '') {
                return strtoupper($candidate);
            }
        }

        if ($order->affiliateReferrer) {
            $candidate = trim((string) $order->affiliateReferrer->referral_code);

            if ($candidate !== '') {
                return strtoupper($candidate);
            }
        }

        return null;
    }
}
