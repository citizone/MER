<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateCommissionRate;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Collection;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/**
 * @group MER  * @subgroup Affiliate Admin
 * @authenticated
 */
class MerAffiliateApiController extends BaseApiController
{
    /**
     * Get affiliate dashboard (admin)
     */
    public function dashboard(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'from_date' => 'nullable|date',
            'to_date' => 'nullable|date',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'date_from' => 'nullable|date',
            'date_to' => 'nullable|date',
            'order_id' => 'nullable|string|max:120',
            'order' => 'nullable|string|max:120',
            'customer_id' => 'nullable|string|max:160',
            'customer' => 'nullable|string|max:160',
            'customer_name' => 'nullable|string|max:160',
            'affiliate_referrer_id' => 'nullable|string|max:160',
            'referrer_id' => 'nullable|string|max:160',
            'affiliate_link_id' => 'nullable|string|max:160',
            'link_id' => 'nullable|string|max:160',
            'beneficiary_id' => 'nullable|string|max:160',
            'beneficiary' => 'nullable|string|max:160',
            'product_id' => 'nullable|string|max:160',
            'product' => 'nullable|string|max:160',
            'product_name' => 'nullable|string|max:160',
            'order_status' => 'nullable|in:pending,confirmed,processing,shipping,completed,canceled',
            'payment_status' => 'nullable|in:unpaid,paid,refunded',
            'order_commission_status' => 'nullable|in:pending,approved,canceled,cancelled,rejected,paid',
            'commission_status' => 'nullable|in:pending,approved,canceled,cancelled,rejected,paid',
            'commission_record_status' => 'nullable|in:pending,approved,canceled,cancelled,rejected,paid',
            'search' => 'nullable|string|max:150',
            'keyword' => 'nullable|string|max:150',
            'q' => 'nullable|string|max:150',
        ], [
            'from_date.date' => 'Tham số from_date phải là ngày hợp lệ.',
            'to_date.date' => 'Tham số to_date phải là ngày hợp lệ.',
            'order_status.in' => 'Tham số order_status không hợp lệ.',
            'payment_status.in' => 'Tham số payment_status không hợp lệ.',
            'order_commission_status.in' => 'Tham số order_commission_status không hợp lệ.',
            'commission_status.in' => 'Tham số commission_status không hợp lệ.',
            'commission_record_status.in' => 'Tham số commission_record_status không hợp lệ.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số lọc Affiliate dashboard không hợp lệ.');
        }

        $filters = $this->resolveDashboardFilters($request);

        if (
            $filters['from_date'] !== null
            && $filters['to_date'] !== null
            && $filters['from_date'] > $filters['to_date']
        ) {
            return $this->apiValidationErrorResponse([
                'from_date' => ['from_date không được lớn hơn to_date.'],
            ], 'Tham số lọc Affiliate dashboard không hợp lệ.');
        }

        $overall = $this->normalizeDashboardSegment($this->buildDashboardSegment(null, $filters));
        $direct = $this->normalizeDashboardSegment($this->buildDashboardSegment(AffiliateService::COMMISSION_TYPE_DIRECT, $filters));
        $indirect = $this->normalizeDashboardSegment($this->buildDashboardSegment(AffiliateService::COMMISSION_TYPE_INDIRECT, $filters));

        return $this->apiSuccessResponse([
            'total_affiliates' => MerCustomer::query()->where('affiliate_status', 'active')->count(),
            'pending_applications' => MerCustomer::query()->where('affiliate_status', 'pending')->count(),
            'total_links' => MerAffiliateLink::query()->count(),
            'active_links' => MerAffiliateLink::query()->where('is_active', true)->count(),
            'pending_commissions' => (float) ($overall['pending_commissions'] ?? 0),
            'approved_commissions' => (float) ($overall['approved_commissions'] ?? 0),
            'pending_payouts' => (float) MerAffiliatePayout::query()
                ->when($filters['beneficiary_id'], fn (Builder $query, int $beneficiaryId) => $query->where('customer_id', $beneficiaryId))
                ->where('status', 'pending')
                ->sum('amount'),
            'paid_payouts' => (float) MerAffiliatePayout::query()
                ->when($filters['beneficiary_id'], fn (Builder $query, int $beneficiaryId) => $query->where('customer_id', $beneficiaryId))
                ->where('status', 'paid')
                ->sum('amount'),
            'filters' => $filters,
            'filter_options' => $this->buildDashboardFilterOptions($filters),
            'overall' => $overall,
            'direct' => $direct,
            'indirect' => $indirect,
        ], 'Affiliate dashboard retrieved successfully');
    }

    /**
     * List affiliate applications (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Filter by affiliate status (inactive, pending, active, rejected). Example: pending
     * @queryParam search string optional Search by email/name/referral code. Example: john
     */
    public function applications(Request $request): JsonResponse
    {
        $query = MerCustomer::query();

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
            $query->where(function ($builder) use ($search): void {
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
            $paginator->getCollection()->map(fn (MerCustomer $customer): array => $this->transformApplication($customer)),
            'Affiliate applications retrieved successfully'
        );
    }

    /**
     * Get affiliate application detail
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Customer ID of affiliate application. Example: 21
     */
    public function application(int $id): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Affiliate application not found');
        }

        return $this->apiSuccessResponse($this->transformApplication($customer), 'Affiliate application retrieved successfully');
    }

    /**
     * Update affiliate application status
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Customer ID of affiliate application. Example: 21
     * @bodyParam affiliate_status string required Target affiliate status (pending, active, rejected, inactive). Example: active
     * @bodyParam affiliate_note string optional Internal note for approval/rejection/update.
     */
    public function updateApplication(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Affiliate application not found');
        }

        $validated = $request->validate([
            'affiliate_status' => 'nullable|in:inactive,pending,active,rejected',
            'status' => 'nullable|in:inactive,pending,active,rejected',
            'affiliate_note' => 'nullable|string|max:1000',
            'note' => 'nullable|string|max:1000',
        ]);

        $targetStatus = trim((string) ($validated['affiliate_status'] ?? $validated['status'] ?? ''));

        if ($targetStatus === '') {
            return $this->apiValidationErrorResponse([
                'affiliate_status' => ['affiliate_status is required'],
            ]);
        }

        $note = $validated['affiliate_note'] ?? $validated['note'] ?? null;

        $customer = match ($targetStatus) {
            'active' => $affiliateService->approveAffiliate($customer, $note),
            'rejected' => $affiliateService->rejectAffiliate($customer, $note),
            'inactive' => $affiliateService->deactivateAffiliate($customer, $note),
            'pending' => tap($customer, function (MerCustomer $model) use ($affiliateService, $note): void {
                $model->forceFill([
                    'role' => $model->role === 'admin' ? 'admin' : 'customer',
                    'affiliate_status' => 'pending',
                    'affiliate_requested_at' => $model->affiliate_requested_at ?: now(),
                    'affiliate_approved_at' => null,
                    'affiliate_rejected_at' => null,
                    'affiliate_note' => $note,
                    'commission_minimum_bypass_by_admin' => false,
                    'commission_minimum_bypass_at' => null,
                ])->save();

                $affiliateService->syncCustomerLinkActivation($model);
            })->fresh(),
            default => $customer,
        };

        return $this->apiSuccessResponse(
            $this->transformApplication($customer),
            'Affiliate application updated successfully'
        );
    }

    /**
     * Approve affiliate application
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Customer ID of affiliate application. Example: 21
     * @bodyParam note string optional Approval note. Example: Approved by admin
     */
    public function approveApplication(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Affiliate application not found');
        }

        $customer = $affiliateService->approveAffiliate($customer, $request->input('note'));

        return $this->apiSuccessResponse($this->transformApplication($customer), 'Affiliate application approved successfully');
    }

    /**
     * Reject affiliate application
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Customer ID of affiliate application. Example: 21
     * @bodyParam note string optional Rejection reason. Example: Missing required info
     */
    public function rejectApplication(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Affiliate application not found');
        }

        $customer = $affiliateService->rejectAffiliate($customer, $request->input('note'));

        return $this->apiSuccessResponse($this->transformApplication($customer), 'Affiliate application rejected successfully');
    }

    /**
     * List affiliate links (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Filter by status (active, inactive). Example: active
     * @queryParam customer_id integer optional Filter by customer ID. Example: 21
     */
    public function links(Request $request): JsonResponse
    {
        $query = MerAffiliateLink::query()->with('customer');

        if ($status = trim((string) $request->input('status', ''))) {
            $normalizedStatus = strtolower($status);
            $isActive = in_array($normalizedStatus, ['active', '1', 'true', 'yes', 'on'], true);
            $isInactive = in_array($normalizedStatus, ['inactive', '0', 'false', 'no', 'off'], true);

            if ($isActive || $isInactive) {
                $query->where('is_active', $isActive);
            }
        }

        if ($customerId = (int) $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('slug', 'like', '%' . $search . '%')
                    ->orWhere('short_code', 'like', '%' . $search . '%')
                    ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%')
                    ->orWhere('coupon_code', 'like', '%' . $search . '%')
                    ->orWhere('destination_url', 'like', '%' . $search . '%')
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%');
                    });
            });
        }

        $sortBy = trim((string) $request->input('sort_by', 'created_at'));
        $sortDirection = $this->resolveSortDirection($request, 'desc');
        $allowedSorts = [
            'id',
            'created_at',
            'updated_at',
            'name',
            'slug',
            'short_code',
            'referral_code',
            'coupon_code',
            'is_active',
            'clicks',
            'conversions',
            'customer_id',
        ];

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        $query->orderBy($sortBy, $sortDirection)->orderByDesc('id');

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliateLink $link): array => $this->transformLink($link)),
            'Affiliate links retrieved successfully'
        );
    }

    /**
     * Get affiliate link detail
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Affiliate link ID. Example: 69
     */
    public function link(int $id): JsonResponse
    {
        $link = MerAffiliateLink::query()->with('customer')->find($id);

        if (! $link) {
            return $this->apiNotFoundResponse('Affiliate link not found');
        }

        return $this->apiSuccessResponse($this->transformLink($link), 'Affiliate link retrieved successfully');
    }

    /**
     * Create affiliate link (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @bodyParam customer_id integer required Customer ID. Example: 21
     * @bodyParam name string required Link name. Example: Default Referral Link
     * @bodyParam slug string optional Custom slug. Example: default-link
     * @bodyParam destination_url string optional Destination URL. Example: ${APP_URL}/?ref=AFF001
     * @bodyParam coupon_code string optional Coupon code. Example: AFF10
     * @bodyParam is_active boolean optional Active status. Example: true
     */
    public function storeLink(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validated = $request->validate([
            'customer_id' => 'required|exists:mer_customers,id',
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'destination_url' => 'nullable|url|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'is_active' => 'nullable|boolean',
        ]);

        $customer = MerCustomer::query()->findOrFail($validated['customer_id']);
        $link = $affiliateService->createLink($customer, $validated);

        return $this->apiSuccessResponse($this->transformLink($link->load('customer')), 'Affiliate link created successfully', 201);
    }

    /**
     * Update affiliate link (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Affiliate link ID. Example: 69
     * @bodyParam name string optional Link name. Example: Campaign A
     * @bodyParam slug string optional Custom slug. Example: campaign-a
     * @bodyParam destination_url string optional Destination URL.
     * @bodyParam coupon_code string optional Coupon code. Example: AFF15
     * @bodyParam is_active boolean optional Active status. Example: false
     */
    public function updateLink(Request $request, int $id): JsonResponse
    {
        $link = MerAffiliateLink::query()->with('customer')->find($id);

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

        return $this->apiSuccessResponse($this->transformLink($link->fresh('customer')), 'Affiliate link updated successfully');
    }

    /**
     * Delete affiliate link (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Affiliate link ID. Example: 69
     */
    public function destroyLink(int $id): JsonResponse
    {
        $link = MerAffiliateLink::query()->find($id);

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
     * List affiliate commissions (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Filter by commission status (pending, approved, canceled). Example: pending
     * @queryParam beneficiary_id integer optional Filter by beneficiary customer ID. Example: 21
     * @queryParam level integer optional Filter by level distance. Example: 2
     * @queryParam commission_type string optional Filter by commission type (direct, indirect). Example: indirect
     */
    public function commissions(Request $request): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'status' => 'nullable|in:pending,approved,canceled,cancelled,rejected,paid',
            'level' => 'nullable|integer|min:1|max:35',
            'commission_type' => 'nullable|in:direct,indirect',
        ], [
            'status.in' => 'Tham số status chỉ chấp nhận: pending, approved, canceled, cancelled, rejected, paid.',
            'level.integer' => 'Tham số level phải là số nguyên.',
            'level.max' => 'Tham số level tối đa là 35.',
            'commission_type.in' => 'Tham số commission_type chỉ chấp nhận: direct, indirect.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số lọc commission không hợp lệ.');
        }

        $query = MerAffiliateCommission::query()
            ->with(['order.affiliateLink', 'order.affiliateReferrer', 'buyer', 'beneficiary', 'affiliateLink'])
            ;

        $status = $this->normalizeDashboardCommissionStatus($request->input('status'));
        if ($status !== null) {
            $query->where('status', $status);
        }

        if ($beneficiaryId = (int) $request->input('beneficiary_id')) {
            $query->where('beneficiary_id', $beneficiaryId);
        }

        if ($buyerId = (int) $request->input('buyer_id')) {
            $query->where('buyer_id', $buyerId);
        }

        if ($orderId = (int) $request->input('order_id')) {
            $query->where('order_id', $orderId);
        }

        if ($level = (int) $request->input('level')) {
            $query->where('level_distance', $level);
        }

        if ($commissionType = trim((string) $request->input('commission_type', ''))) {
            $this->applyCommissionTypeFilter($query, $commissionType);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('notes', 'like', '%' . $search . '%')
                    ->orWhereHas('order', function (Builder $orderQuery) use ($search): void {
                        $orderQuery
                            ->where('order_code', 'like', '%' . $search . '%')
                            ->orWhere('customer_name', 'like', '%' . $search . '%')
                            ->orWhere('customer_email', 'like', '%' . $search . '%')
                            ->orWhere('customer_phone', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%');
                    })
                    ->orWhereHas('buyer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%');
                    })
                    ->orWhereHas('beneficiary', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%');
                    });
            });
        }

        $sortBy = trim((string) $request->input('sort_by', 'created_at'));
        $sortDirection = $this->resolveSortDirection($request, 'desc');
        $allowedSorts = [
            'id',
            'order_id',
            'buyer_id',
            'beneficiary_id',
            'affiliate_link_id',
            'level_distance',
            'percentage',
            'base_amount',
            'commission_amount',
            'status',
            'approved_at',
            'canceled_at',
            'created_at',
            'updated_at',
        ];

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        $query->orderBy($sortBy, $sortDirection)->orderByDesc('id');

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliateCommission $commission): array => $this->transformCommission($commission)),
            'Affiliate commissions retrieved successfully'
        );
    }

    /**
     * Get commission detail
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Commission ID. Example: 29
     */
    public function commission(int $id): JsonResponse
    {
        $commission = MerAffiliateCommission::query()->with(['order.affiliateLink', 'order.affiliateReferrer', 'buyer', 'beneficiary', 'affiliateLink'])->find($id);

        if (! $commission) {
            return $this->apiNotFoundResponse('Affiliate commission not found');
        }

        return $this->apiSuccessResponse($this->transformCommission($commission), 'Affiliate commission retrieved successfully');
    }

    /**
     * Update commission info
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Commission ID. Example: 29
     * @bodyParam status string optional Status update (pending, approved, canceled). Example: approved
     * @bodyParam notes string optional Commission note. Example: Reviewed by admin
     * @bodyParam note string optional Alias of notes. Example: Reviewed by admin
     */
    public function updateCommission(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $commission = MerAffiliateCommission::query()->find($id);

        if (! $commission) {
            return $this->apiNotFoundResponse('Affiliate commission not found');
        }

        $validator = Validator::make($request->all(), [
            'status' => 'nullable|in:pending,approved,canceled,cancelled',
            'notes' => 'nullable|string|max:2000',
            'note' => 'nullable|string|max:2000',
        ], [
            'status.in' => 'Tham số status chỉ chấp nhận: pending, approved, canceled.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số cập nhật commission không hợp lệ.');
        }

        $validated = $validator->validated();
        $normalizedStatus = $this->normalizeDashboardCommissionStatus($validated['status'] ?? null);
        $noteValue = trim((string) ($validated['notes'] ?? $validated['note'] ?? ''));
        $note = $noteValue !== '' ? $noteValue : null;
        $statusChanged = false;

        if ($normalizedStatus === 'approved') {
            $commission = $affiliateService->approveCommission($commission);
            $statusChanged = true;
        } elseif ($normalizedStatus === 'canceled') {
            $commission = $affiliateService->cancelCommission($commission, $note);
            $statusChanged = true;
        } elseif ($normalizedStatus === 'pending' && $commission->status !== 'pending') {
            return $this->apiValidationErrorResponse([
                'status' => ['Không thể đưa commission đã duyệt/hủy về trạng thái pending.'],
            ], 'Cập nhật commission không hợp lệ.');
        }

        if ($request->has('notes') || $request->has('note')) {
            $commission->forceFill([
                'notes' => $note,
            ])->save();
        }

        if (! $statusChanged && ! ($request->has('notes') || $request->has('note'))) {
            return $this->apiValidationErrorResponse([
                'status' => ['Vui lòng cung cấp status hoặc notes để cập nhật.'],
            ], 'Cập nhật commission không hợp lệ.');
        }

        $commission = $commission->fresh(['order.affiliateLink', 'order.affiliateReferrer', 'buyer', 'beneficiary', 'affiliateLink']);

        return $this->apiSuccessResponse($this->transformCommission($commission), 'Affiliate commission updated successfully');
    }

    /**
     * Approve commission
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Commission ID. Example: 29
     */
    public function approveCommission(int $id, AffiliateService $affiliateService): JsonResponse
    {
        $commission = MerAffiliateCommission::query()->find($id);

        if (! $commission) {
            return $this->apiNotFoundResponse('Affiliate commission not found');
        }

        $commission = $affiliateService->approveCommission($commission);

        return $this->apiSuccessResponse($this->transformCommission($commission), 'Affiliate commission approved successfully');
    }

    /**
     * Cancel commission
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Commission ID. Example: 29
     * @bodyParam note string optional Cancel note/reason. Example: Duplicate record
     */
    public function cancelCommission(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $commission = MerAffiliateCommission::query()->find($id);

        if (! $commission) {
            return $this->apiNotFoundResponse('Affiliate commission not found');
        }

        $commission = $affiliateService->cancelCommission($commission, $request->input('note'));

        return $this->apiSuccessResponse($this->transformCommission($commission), 'Affiliate commission canceled successfully');
    }

    /**
     * List affiliate payouts (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     * @queryParam status string optional Filter by payout status (pending, approved, paid, rejected). Example: pending
     * @queryParam customer_id integer optional Filter by customer ID. Example: 21
     */
    public function payouts(Request $request): JsonResponse
    {
        $query = MerAffiliatePayout::query()->with('customer');

        if ($status = trim((string) $request->input('status', ''))) {
            $normalizedStatus = $this->normalizeDashboardCommissionStatus($status) ?? $status;
            $query->where('status', $normalizedStatus);
        }

        if ($customerId = (int) $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('payment_method', 'like', '%' . $search . '%')
                    ->orWhere('note', 'like', '%' . $search . '%')
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . strtoupper($search) . '%');
                    });
            });
        }

        $sortBy = trim((string) $request->input('sort_by', 'created_at'));
        $sortDirection = $this->resolveSortDirection($request, 'desc');
        $allowedSorts = [
            'id',
            'customer_id',
            'amount',
            'payment_method',
            'status',
            'reviewed_at',
            'paid_at',
            'created_at',
            'updated_at',
        ];

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        $query->orderBy($sortBy, $sortDirection)->orderByDesc('id');

        $paginator = $query->paginate($this->resolvePerPage($request))->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliatePayout $payout): array => $this->transformPayout($payout)),
            'Affiliate payouts retrieved successfully'
        );
    }

    /**
     * Get payout detail
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Payout ID. Example: 11
     */
    public function payout(int $id): JsonResponse
    {
        $payout = MerAffiliatePayout::query()->with('customer')->find($id);

        if (! $payout) {
            return $this->apiNotFoundResponse('Affiliate payout not found');
        }

        return $this->apiSuccessResponse($this->transformPayout($payout), 'Affiliate payout retrieved successfully');
    }

    /**
     * Update payout status
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Payout ID. Example: 11
     * @bodyParam status string required New status (pending, approved, paid, rejected). Example: approved
     * @bodyParam note string optional Review note. Example: Verified and approved
     */
    public function updatePayout(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $payout = MerAffiliatePayout::query()->find($id);

        if (! $payout) {
            return $this->apiNotFoundResponse('Affiliate payout not found');
        }

        $validated = $request->validate([
            'status' => 'required|in:pending,approved,paid,rejected',
            'note' => 'nullable|string|max:1000',
        ]);

        $payout = $affiliateService->updatePayoutStatus($payout, $validated['status'], $validated['note'] ?? null);

        return $this->apiSuccessResponse($this->transformPayout($payout), 'Affiliate payout updated successfully');
    }

    /**
     * Get affiliate reports
     *
     * @queryParam period integer optional Report period in days (7,30,90,365). Example: 30
     */
    public function reports(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $period = (int) $request->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();
        $program = $affiliateService->getProgramSettings();
        $rates = MerAffiliateCommissionRate::query()->where('is_active', true)->orderBy('level')->get();

        return $this->apiSuccessResponse([
            'period' => $period,
            'program' => $program,
            'stats' => [
                'applications' => MerCustomer::query()->where('affiliate_requested_at', '>=', $startDate)->count(),
                'new_active_affiliates' => MerCustomer::query()->where('affiliate_approved_at', '>=', $startDate)->count(),
                'pending_commissions' => (float) MerAffiliateCommission::query()->where('created_at', '>=', $startDate)->where('status', 'pending')->sum('commission_amount'),
                'approved_commissions' => (float) MerAffiliateCommission::query()->where('created_at', '>=', $startDate)->where('status', 'approved')->sum('commission_amount'),
                'requested_payouts' => (float) MerAffiliatePayout::query()->where('created_at', '>=', $startDate)->sum('amount'),
                'paid_payouts' => (float) MerAffiliatePayout::query()->where('created_at', '>=', $startDate)->where('status', 'paid')->sum('amount'),
                'risk_total_rate' => (float) $rates->sum('percentage'),
                'estimated_margin_percentage' => (float) ($program['estimated_margin_percentage'] ?? 0),
                'direct_commissions' => (float) MerAffiliateCommission::query()
                    ->where('created_at', '>=', $startDate)
                    ->tap(fn ($query) => $this->applyCommissionTypeFilter($query, AffiliateService::COMMISSION_TYPE_DIRECT))
                    ->sum('commission_amount'),
                'indirect_commissions' => (float) MerAffiliateCommission::query()
                    ->where('created_at', '>=', $startDate)
                    ->tap(fn ($query) => $this->applyCommissionTypeFilter($query, AffiliateService::COMMISSION_TYPE_INDIRECT))
                    ->sum('commission_amount'),
            ],
            'rates' => $rates->map(fn (MerAffiliateCommissionRate $rate): array => [
                'level' => (int) $rate->level,
                'percentage' => (float) $rate->percentage,
                'is_active' => (bool) $rate->is_active,
                'description' => $rate->description,
            ])->values()->all(),
        ], 'Affiliate reports retrieved successfully');
    }

    /**
     * Get affiliate network tree (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @queryParam root_customer_id integer optional Root affiliate customer ID. Example: 21
     * @queryParam all_roots boolean optional Return merged tree for all root branches. Example: true
     * @queryParam depth integer optional Max depth level from root (1-25). Example: 5
     * @queryParam search string optional Search by name, email, referral code. Example: nguyen
     * @queryParam target_id integer optional Target customer id for lineage detail. Example: 66
     */
    public function networkTree(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $allRootsRaw = $request->input('all_roots', null);
        $allRoots = $this->parseNullableBooleanInput($allRootsRaw);

        if ($allRootsRaw !== null && $allRoots === null) {
            return $this->apiValidationErrorResponse([
                'all_roots' => ['Tham số all_roots phải là true/false, 1/0, yes/no hoặc on/off.'],
            ], 'Tham số network tree không hợp lệ.');
        }

        $allRoots = (bool) $allRoots;
        $depth = min(25, max(1, (int) $request->input('depth', 5)));
        $search = trim((string) $request->input('search', ''));
        $targetId = (int) $request->input('target_id', 0);

        if ($allRoots) {
            $payload = $this->buildAllRootsNetworkTreePayload($affiliateService, $depth, $search, $targetId);

            if (! $payload) {
                return $this->apiNotFoundResponse('Root affiliate customer not found');
            }

            return $this->apiSuccessResponse($payload, 'Affiliate network tree retrieved successfully');
        }

        $rootCustomer = $this->resolveRootCustomerForNetwork((int) $request->input('root_customer_id', 0));

        if (! $rootCustomer) {
            return $this->apiNotFoundResponse('Root affiliate customer not found');
        }

        $rootPath = (string) ($rootCustomer->path ?: '');
        $rootDepth = count($affiliateService->parsePathSegments($rootPath));

        $query = $affiliateService->downlineQuery($rootCustomer)->latest('created_at');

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
            $target = $targetId === (int) $rootCustomer->id
                ? $rootCustomer
                : $affiliateService->downlineQuery($rootCustomer)->where('id', $targetId)->first();

            if ($target) {
                $lineage = $this->buildLineageForRoot($rootCustomer, $target, $affiliateService);
            }
        }

        return $this->apiSuccessResponse([
            'root' => $this->transformApplication($rootCustomer),
            'summary' => [
                'depth' => $depth,
                'total_nodes' => $nodes->count(),
                'all_roots' => false,
                'root_nodes' => 1,
            ],
            'nodes' => $nodes->map(
                fn (MerCustomer $item): array => $this->mapNetworkNode($item, $affiliateService, $rootDepth)
            )->values()->all(),
            'lineage' => $lineage,
        ], 'Affiliate network tree retrieved successfully');
    }

    /**
     * Get order commission trace (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id string required Order ID or order code. Example: AFF-DEMO-ORDER-001
     */
    public function orderTrace(string $id, AffiliateService $affiliateService): JsonResponse
    {
        $order = $this->resolveOrderByIdentifier($id);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        return $this->apiSuccessResponse(
            $affiliateService->buildOrderCommissionTrace($order),
            'Affiliate order commission trace retrieved successfully'
        );
    }

    /**
     * Affiliate lookup by customer keyword or order code
     *
     * @queryParam q string required Search keyword (customer name/email/referral code/order code). Example: AFF-DEMO-ORDER-001
     * @queryParam limit integer optional Max records per section (1-50). Example: 20
     * @queryParam include_order_trace boolean optional Include full order commission trace for matched orders. Example: true
     */
    public function lookup(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'q' => 'required|string|min:2|max:120',
            'limit' => 'nullable|integer|min:1|max:50',
        ], [
            'q.required' => 'Tham số q là bắt buộc.',
            'q.min' => 'Tham số q phải có tối thiểu 2 ký tự.',
            'limit.integer' => 'Tham số limit phải là số nguyên.',
            'limit.max' => 'Tham số limit tối đa là 50.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Dữ liệu tra cứu Affiliate không hợp lệ.');
        }

        $validated = $validator->validated();
        $keyword = trim((string) $validated['q']);
        $limit = (int) ($validated['limit'] ?? 20);
        $includeOrderTraceRaw = $request->input('include_order_trace', null);
        $includeOrderTrace = $this->parseNullableBooleanInput($includeOrderTraceRaw);

        if ($includeOrderTraceRaw !== null && $includeOrderTrace === null) {
            return $this->apiValidationErrorResponse([
                'include_order_trace' => ['Tham số include_order_trace phải là true/false, 1/0, yes/no hoặc on/off.'],
            ], 'Dữ liệu tra cứu Affiliate không hợp lệ.');
        }

        $includeOrderTrace = (bool) $includeOrderTrace;
        $normalizedKeyword = strtoupper($keyword);

        $customerQuery = MerCustomer::query()
            ->where(function ($builder) use ($keyword, $normalizedKeyword): void {
                $builder
                    ->where('email', 'like', '%' . $keyword . '%')
                    ->orWhere('first_name', 'like', '%' . $keyword . '%')
                    ->orWhere('last_name', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalizedKeyword . '%');
            })
            ->latest('updated_at')
            ->limit($limit);

        if (ctype_digit($keyword)) {
            $customerQuery->orWhere('id', (int) $keyword);
        }

        $customers = $customerQuery->get([
            'id',
            'email',
            'first_name',
            'last_name',
            'phone_number',
            'role',
            'status',
            'referral_code',
            'affiliate_status',
            'parent_id',
            'path',
            'created_at',
            'updated_at',
        ]);

        $customerOrderStats = MerOrder::query()
            ->selectRaw('customer_id, COUNT(*) as orders_count, SUM(total) as total_order_amount, MAX(created_at) as last_order_at')
            ->whereNotNull('customer_id')
            ->whereIn('customer_id', $customers->pluck('id')->all())
            ->groupBy('customer_id')
            ->get()
            ->keyBy('customer_id');

        $orderQuery = MerOrder::query()
            ->with([
                'customer:id,first_name,last_name,email,referral_code,parent_id,path,affiliate_status,role,status',
                'affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,status',
                'affiliateLink:id,name,short_code,referral_code,customer_id',
            ])
            ->where(function ($builder) use ($keyword, $normalizedKeyword): void {
                $builder
                    ->where('order_code', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_name', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_email', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalizedKeyword . '%');
            })
            ->latest('created_at')
            ->limit($limit);

        if (ctype_digit($keyword)) {
            $orderQuery->orWhere('id', (int) $keyword);
        }

        $orders = $orderQuery->get();

        return $this->apiSuccessResponse([
            'query' => $keyword,
            'summary' => [
                'matched_customers' => $customers->count(),
                'matched_orders' => $orders->count(),
            ],
            'customers' => $customers->map(function (MerCustomer $customer) use ($affiliateService, $customerOrderStats): array {
                $stats = $customerOrderStats->get($customer->id);

                return [
                    'id' => (int) $customer->id,
                    'full_name' => (string) ($customer->full_name ?: ''),
                    'email' => (string) ($customer->email ?: ''),
                    'phone_number' => (string) ($customer->phone_number ?: ''),
                    'referral_code' => (string) ($customer->referral_code ?: ''),
                    'role' => (string) ($customer->role ?: ''),
                    'status' => (string) ($customer->status ?: ''),
                    'affiliate_status' => (string) ($customer->affiliate_status ?: ''),
                    'parent_id' => $customer->parent_id ? (int) $customer->parent_id : null,
                    'lineage' => $this->buildLineageForCustomer($customer, $affiliateService),
                    'downline_count' => $affiliateService->downlineQuery($customer)->count(),
                    'orders_count' => (int) ($stats->orders_count ?? 0),
                    'total_order_amount' => (float) ($stats->total_order_amount ?? 0),
                    'last_order_at' => ! empty($stats->last_order_at) ? (string) $stats->last_order_at : null,
                ];
            })->values()->all(),
            'orders' => $orders->map(function (MerOrder $order) use ($affiliateService, $includeOrderTrace, $keyword): array {
                $isExactOrderLookup = strcasecmp((string) $order->order_code, $keyword) === 0
                    || (ctype_digit($keyword) && (int) $order->id === (int) $keyword);

                return $this->transformOrderLookup(
                    $order,
                    $affiliateService,
                    $includeOrderTrace || $isExactOrderLookup
                );
            })->values()->all(),
        ], 'Affiliate lookup retrieved successfully');
    }

    /**
     * Affiliate network report by keyword (admin)
     *
     * @queryParam q string required Keyword: name, email, phone, order code, referral code, full name with/without accents. Example: nguyen van a
     * @queryParam limit integer optional Max target customers returned (1-20). Example: 5
     * @queryParam depth integer optional Max hierarchy depth from top root (1-35). Example: 35
     * @queryParam max_nodes integer optional Max hierarchy nodes returned per target (50-5000). Example: 2000
     * @queryParam orders_limit integer optional Max order details per member in each section (1-100). Example: 20
     */
    public function networkReport(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'q' => 'required|string|min:1|max:160',
            'limit' => 'nullable|integer|min:1|max:20',
            'depth' => 'nullable|integer|min:1|max:35',
            'max_nodes' => 'nullable|integer|min:50|max:5000',
            'orders_limit' => 'nullable|integer|min:1|max:100',
        ], [
            'q.required' => 'Tham số q là bắt buộc.',
            'limit.integer' => 'Tham số limit phải là số nguyên.',
            'limit.max' => 'Tham số limit tối đa là 20.',
            'depth.integer' => 'Tham số depth phải là số nguyên.',
            'depth.max' => 'Tham số depth tối đa là 35.',
            'max_nodes.integer' => 'Tham số max_nodes phải là số nguyên.',
            'max_nodes.max' => 'Tham số max_nodes tối đa là 5000.',
            'orders_limit.integer' => 'Tham số orders_limit phải là số nguyên.',
            'orders_limit.max' => 'Tham số orders_limit tối đa là 100.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số network report không hợp lệ.');
        }

        $validated = $validator->validated();
        $keyword = trim((string) $validated['q']);
        $limit = (int) ($validated['limit'] ?? 5);
        $depth = (int) ($validated['depth'] ?? 35);
        $maxNodes = (int) ($validated['max_nodes'] ?? 2000);
        $ordersLimit = (int) ($validated['orders_limit'] ?? 20);

        $targets = $this->resolveAffiliateReportTargets($keyword, $limit);

        if ($targets->isEmpty()) {
            return $this->apiSuccessResponse([
                'query' => $keyword,
                'summary' => [
                    'matched_targets' => 0,
                    'reported_targets' => 0,
                ],
                'reports' => null,
            ], 'Affiliate network report retrieved successfully');
        }

        $reports = $targets
            ->map(fn (MerCustomer $target): array => $this->buildAffiliateNetworkReportForTarget(
                $target,
                $affiliateService,
                $depth,
                $maxNodes,
                $ordersLimit
            ))
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'query' => $keyword,
            'summary' => [
                'matched_targets' => $targets->count(),
                'reported_targets' => count($reports),
            ],
            'reports' => $this->nullIfEmptyArray($reports),
        ], 'Affiliate network report retrieved successfully');
    }

    /**
     * Get customer affiliate trace (admin)
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam id integer required Customer ID. Example: 21
     * @queryParam depth integer optional Max downline depth (1-25). Example: 5
     * @queryParam include_orders boolean optional Include purchased/referred orders. Example: true
     * @queryParam orders_limit integer optional Max orders in each list (1-50). Example: 20
     */
    public function customerTrace(int $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'depth' => 'nullable|integer|min:1|max:25',
            'orders_limit' => 'nullable|integer|min:1|max:50',
        ], [
            'depth.integer' => 'Tham số depth phải là số nguyên.',
            'depth.max' => 'Tham số depth tối đa là 25.',
            'orders_limit.integer' => 'Tham số orders_limit phải là số nguyên.',
            'orders_limit.max' => 'Tham số orders_limit tối đa là 50.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số customer trace không hợp lệ.');
        }

        $customer = MerCustomer::query()->find($id);

        if (! $customer) {
            return $this->apiNotFoundResponse('Customer not found');
        }

        $validated = $validator->validated();
        $depth = (int) ($validated['depth'] ?? 5);
        $includeOrdersRaw = $request->input('include_orders', null);
        $includeOrders = $this->parseNullableBooleanInput($includeOrdersRaw);

        if ($includeOrdersRaw !== null && $includeOrders === null) {
            return $this->apiValidationErrorResponse([
                'include_orders' => ['Tham số include_orders phải là true/false, 1/0, yes/no hoặc on/off.'],
            ], 'Tham số customer trace không hợp lệ.');
        }

        $includeOrders = $includeOrders === null ? true : $includeOrders;
        $ordersLimit = (int) ($validated['orders_limit'] ?? 20);
        $rootPath = (string) ($customer->path ?: '');
        $rootDepth = count($affiliateService->parsePathSegments($rootPath));

        $downlineQuery = $affiliateService->downlineQuery($customer);
        $downlineQuery->whereRaw(
            '((LENGTH(path) - LENGTH(REPLACE(path, "|", ""))) / 2) - ((LENGTH(?) - LENGTH(REPLACE(?, "|", ""))) / 2) <= ?',
            [$rootPath, $rootPath, $depth]
        );

        $downlineNodes = $downlineQuery
            ->latest('created_at')
            ->limit(2000)
            ->get(['id', 'parent_id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status', 'role', 'path', 'created_at']);

        $purchasedOrders = collect();
        $referredOrders = collect();

        if ($includeOrders) {
            $purchasedOrders = MerOrder::query()
                ->with([
                    'customer:id,first_name,last_name,email,referral_code,parent_id,path,affiliate_status,role,status',
                    'affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,status',
                    'affiliateLink:id,name,short_code,referral_code,customer_id',
                ])
                ->where('customer_id', $customer->id)
                ->latest('created_at')
                ->limit($ordersLimit)
                ->get();

            $referredOrders = MerOrder::query()
                ->with([
                    'customer:id,first_name,last_name,email,referral_code,parent_id,path,affiliate_status,role,status',
                    'affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,status',
                    'affiliateLink:id,name,short_code,referral_code,customer_id',
                ])
                ->where('affiliate_referrer_id', $customer->id)
                ->latest('created_at')
                ->limit($ordersLimit)
                ->get();
        }

        $commissionBaseQuery = MerAffiliateCommission::query()->where('beneficiary_id', $customer->id);
        $directCommissionQuery = MerAffiliateCommission::query()->where('beneficiary_id', $customer->id);
        $indirectCommissionQuery = MerAffiliateCommission::query()->where('beneficiary_id', $customer->id);

        $this->applyCommissionTypeFilter($directCommissionQuery, AffiliateService::COMMISSION_TYPE_DIRECT);
        $this->applyCommissionTypeFilter($indirectCommissionQuery, AffiliateService::COMMISSION_TYPE_INDIRECT);

        return $this->apiSuccessResponse([
            'customer' => $this->transformApplication($customer),
            'lineage' => $this->buildLineageForCustomer($customer, $affiliateService),
            'downline' => [
                'depth' => $depth,
                'total_nodes' => $downlineNodes->count(),
                'nodes' => $downlineNodes->map(
                    fn (MerCustomer $item): array => $this->mapNetworkNode($item, $affiliateService, $rootDepth)
                )->values()->all(),
            ],
            'commissions' => [
                'records' => (clone $commissionBaseQuery)->count(),
                'total_amount' => (float) (clone $commissionBaseQuery)->sum('commission_amount'),
                'direct_amount' => (float) (clone $directCommissionQuery)->sum('commission_amount'),
                'indirect_amount' => (float) (clone $indirectCommissionQuery)->sum('commission_amount'),
                'pending_amount' => (float) (clone $commissionBaseQuery)->where('status', 'pending')->sum('commission_amount'),
                'approved_amount' => (float) (clone $commissionBaseQuery)->where('status', 'approved')->sum('commission_amount'),
                'canceled_amount' => (float) (clone $commissionBaseQuery)->where('status', 'canceled')->sum('commission_amount'),
            ],
            'orders' => [
                'include_orders' => $includeOrders,
                'purchased' => $purchasedOrders->map(
                    fn (MerOrder $order): array => $this->transformOrderLookup($order, $affiliateService, false)
                )->values()->all(),
                'referred' => $referredOrders->map(
                    fn (MerOrder $order): array => $this->transformOrderLookup($order, $affiliateService, false)
                )->values()->all(),
            ],
        ], 'Affiliate customer trace retrieved successfully');
    }

    /**
     * Get buyers of a product with affiliate relation context
     * @subgroup Affiliate Admin Customer
     *
     * @urlParam productId integer required Product ID. Example: 80
     * @queryParam limit integer optional Max buyers returned (1-200). Example: 50
     * @queryParam orders_limit integer optional Max sample orders per buyer (1-20). Example: 5
     * @queryParam include_guests boolean optional Include guest orders without customer_id. Example: true
     */
    public function productBuyers(int $productId, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validator = Validator::make($request->all(), [
            'limit' => 'nullable|integer|min:1|max:200',
            'orders_limit' => 'nullable|integer|min:1|max:20',
        ], [
            'limit.integer' => 'Tham số limit phải là số nguyên.',
            'limit.max' => 'Tham số limit tối đa là 200.',
            'orders_limit.integer' => 'Tham số orders_limit phải là số nguyên.',
            'orders_limit.max' => 'Tham số orders_limit tối đa là 20.',
        ]);

        if ($validator->fails()) {
            return $this->apiValidationErrorResponse($validator->errors(), 'Tham số product buyers không hợp lệ.');
        }

        $product = MerProduct::query()->find($productId);

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        $validated = $validator->validated();
        $buyersLimit = (int) ($validated['limit'] ?? 50);
        $ordersLimit = (int) ($validated['orders_limit'] ?? 5);
        $includeGuestsRaw = $request->input('include_guests', null);
        $includeGuests = $this->parseNullableBooleanInput($includeGuestsRaw);

        if ($includeGuestsRaw !== null && $includeGuests === null) {
            return $this->apiValidationErrorResponse([
                'include_guests' => ['Tham số include_guests phải là true/false, 1/0, yes/no hoặc on/off.'],
            ], 'Tham số product buyers không hợp lệ.');
        }

        $includeGuests = $includeGuests === null ? true : $includeGuests;

        $orderItems = MerOrderItem::query()
            ->with([
                'order.customer:id,first_name,last_name,email,referral_code,parent_id,path,affiliate_status,role,status',
                'order.affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,status',
                'order.affiliateLink:id,name,short_code,referral_code,customer_id',
            ])
            ->where('product_id', $product->id)
            ->latest('created_at')
            ->limit(5000)
            ->get();

        $buyers = [];

        foreach ($orderItems as $item) {
            $order = $item->order;

            if (! $order) {
                continue;
            }

            $isGuest = ! $order->customer_id;

            if ($isGuest && ! $includeGuests) {
                continue;
            }

            $buyerKey = $order->customer_id
                ? 'customer:' . $order->customer_id
                : 'guest:' . md5(strtolower((string) ($order->customer_email ?: '')) . '|' . (string) ($order->customer_phone ?: ''));

            if (! isset($buyers[$buyerKey])) {
                $buyers[$buyerKey] = [
                    'buyer_type' => $isGuest ? 'guest' : 'customer',
                    'customer' => $order->customer ? [
                        'id' => (int) $order->customer->id,
                        'full_name' => (string) ($order->customer->full_name ?: ''),
                        'email' => (string) ($order->customer->email ?: ''),
                        'referral_code' => (string) ($order->customer->referral_code ?: ''),
                        'affiliate_status' => (string) ($order->customer->affiliate_status ?: ''),
                    ] : null,
                    'guest' => $isGuest ? [
                        'name' => (string) ($order->customer_name ?: ''),
                        'email' => (string) ($order->customer_email ?: ''),
                        'phone' => (string) ($order->customer_phone ?: ''),
                    ] : null,
                    'order_ids' => [],
                    'orders_count' => 0,
                    'quantity_total' => 0,
                    'amount_total' => 0.0,
                    'latest_order_at' => null,
                    'lineage' => [],
                    'orders' => [],
                ];

                if ($order->customer instanceof MerCustomer) {
                    $buyers[$buyerKey]['lineage'] = $this->buildLineageForCustomer($order->customer, $affiliateService);
                }
            }

            if (! in_array((int) $order->id, $buyers[$buyerKey]['order_ids'], true)) {
                $buyers[$buyerKey]['order_ids'][] = (int) $order->id;
                $buyers[$buyerKey]['orders_count']++;
            }

            $buyers[$buyerKey]['quantity_total'] += (int) $item->qty;
            $buyers[$buyerKey]['amount_total'] += (float) $item->sub_total;

            if (
                $buyers[$buyerKey]['latest_order_at'] === null
                || (string) $order->created_at > (string) $buyers[$buyerKey]['latest_order_at']
            ) {
                $buyers[$buyerKey]['latest_order_at'] = $order->created_at?->toIso8601String();
            }

            if (count($buyers[$buyerKey]['orders']) < $ordersLimit) {
                $buyers[$buyerKey]['orders'][] = $this->transformOrderLookup($order, $affiliateService, false);
            }
        }

        $buyers = collect($buyers)
            ->map(function (array $buyer): array {
                unset($buyer['order_ids']);
                $buyer['amount_total'] = round((float) $buyer['amount_total'], 2);

                return $buyer;
            })
            ->sortByDesc('amount_total')
            ->values()
            ->take($buyersLimit)
            ->all();

        return $this->apiSuccessResponse([
            'product' => [
                'id' => (int) $product->id,
                'name' => (string) ($product->name ?: ''),
                'sku' => (string) ($product->sku ?: ''),
                'slug' => (string) ($product->slug ?: ''),
                'price' => (float) ($product->price ?? 0),
                'sale_price' => $product->sale_price !== null ? (float) $product->sale_price : null,
                'status' => (string) ($product->status ?: ''),
            ],
            'summary' => [
                'buyers_count' => count($buyers),
                'order_item_records' => $orderItems->count(),
            ],
            'buyers' => $buyers,
        ], 'Affiliate product buyers retrieved successfully');
    }

    /**
     * Get affiliate program settings
     */
    public function settings(AffiliateService $affiliateService): JsonResponse
    {
        return $this->apiSuccessResponse($affiliateService->getProgramSettings(), 'Affiliate settings retrieved successfully');
    }

    /**
     * List commission rates
     *
     * @queryParam page integer optional Page number. Example: 1
     * @queryParam per_page integer optional Items per page (max 100). Example: 20
     */
    public function rates(Request $request): JsonResponse
    {
        $paginator = MerAffiliateCommissionRate::query()
            ->orderBy('level')
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->getCollection()->map(fn (MerAffiliateCommissionRate $rate): array => [
                'id' => (int) $rate->id,
                'level' => (int) $rate->level,
                'percentage' => (float) $rate->percentage,
                'is_active' => (bool) $rate->is_active,
                'description' => $rate->description,
                'updated_at' => $rate->updated_at?->toIso8601String(),
            ]),
            'Affiliate commission rates retrieved successfully'
        );
    }

    /**
     * Update affiliate program settings
     *
     * @bodyParam max_levels integer required Maximum hierarchy levels. Example: 35
     * @bodyParam minimum_payout_amount number required Minimum payout amount. Example: 100000
     * @bodyParam minimum_order_amount_for_commission number required Minimum order amount to be eligible for commission. Example: 3000000
     * @bodyParam estimated_margin_percentage number required Estimated margin percentage. Example: 35
     * @bodyParam default_destination_url string required Default referral destination URL. Example: ${APP_URL}/
     * @bodyParam allow_customer_application boolean optional Allow customer affiliate self-application. Example: true
     * @bodyParam rates array required Commission rates list.
     * @bodyParam rates[].level integer required Affiliate level. Example: 1
     * @bodyParam rates[].percentage number required Commission percentage. Example: 10
     * @bodyParam rates[].description string optional Description. Example: Level 1 commission
     * @bodyParam rates[].is_active boolean optional Active status. Example: true
     */
    public function updateSettings(Request $request, AffiliateService $affiliateService): JsonResponse
    {
        $validated = $request->validate([
            'max_levels' => 'required|integer|min:1|max:35',
            'minimum_payout_amount' => 'required|numeric|min:0',
            'minimum_order_amount_for_commission' => 'required|numeric|min:0',
            'estimated_margin_percentage' => 'required|numeric|min:0|max:100',
            'default_destination_url' => 'required|url|max:500',
            'allow_customer_application' => 'nullable|boolean',
            'rates' => 'required|array|min:1',
            'rates.*.level' => 'required|integer|min:1|max:35',
            'rates.*.percentage' => 'required|numeric|min:0|max:100',
            'rates.*.description' => 'nullable|string|max:255',
            'rates.*.is_active' => 'nullable|boolean',
        ]);

        $this->assertRatesDescending($validated['rates']);

        $settings = $affiliateService->setProgramSettings([
            'max_levels' => $validated['max_levels'],
            'minimum_payout_amount' => $validated['minimum_payout_amount'],
            'minimum_order_amount_for_commission' => $validated['minimum_order_amount_for_commission'],
            'estimated_margin_percentage' => $validated['estimated_margin_percentage'],
            'default_destination_url' => $validated['default_destination_url'],
            'allow_customer_application' => (bool) ($validated['allow_customer_application'] ?? false),
        ]);

        foreach ($validated['rates'] as $ratePayload) {
            MerAffiliateCommissionRate::query()->updateOrCreate(
                ['level' => $ratePayload['level']],
                [
                    'percentage' => $ratePayload['percentage'],
                    'description' => $ratePayload['description'] ?? null,
                    'is_active' => (bool) ($ratePayload['is_active'] ?? false),
                ]
            );
        }

        return $this->apiSuccessResponse($settings, 'Affiliate settings updated successfully');
    }

    protected function transformApplication(MerCustomer $customer): array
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
            'customer_id' => (int) $link->customer_id,
            'customer' => $link->customer ? [
                'id' => (int) $link->customer->id,
                'email' => $link->customer->email,
                'full_name' => $link->customer->full_name,
                'affiliate_status' => $link->customer->affiliate_status,
            ] : null,
            'name' => $link->name,
            'referral_code' => $link->referral_code,
            'slug' => $link->slug,
            'short_code' => $link->short_code,
            'destination_url' => $link->destination_url,
            'coupon_code' => $link->coupon_code,
            'is_active' => (bool) $link->is_active,
            'clicks' => (int) $link->clicks,
            'conversions' => (int) $link->conversions,
            'metadata' => $link->metadata,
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
                'email' => $commission->buyer->email,
                'full_name' => $commission->buyer->full_name,
            ] : null,
            'beneficiary' => $commission->beneficiary ? [
                'id' => (int) $commission->beneficiary->id,
                'email' => $commission->beneficiary->email,
                'full_name' => $commission->beneficiary->full_name,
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

    protected function assertRatesDescending(array $rates): void
    {
        $activeRates = collect($rates)
            ->filter(fn (array $rate): bool => (bool) ($rate['is_active'] ?? false))
            ->sortBy('level')
            ->values();

        $previous = null;

        foreach ($activeRates as $item) {
            $current = (float) $item['percentage'];

            if ($previous !== null && $current > $previous) {
                throw ValidationException::withMessages([
                    'rates' => ['Commission rates must be descending by level so upper levels do not exceed lower levels.'],
                ]);
            }

            $previous = $current;
        }
    }

    protected function resolveDashboardFilters(Request $request): array
    {
        $orderIdentifier = trim((string) ($request->input('order_id', $request->input('order_code', $request->input('order', '')))));
        $search = trim((string) ($request->input('search', $request->input('keyword', $request->input('q', '')))));
        [$customerId, $customerKeyword] = $this->resolveDashboardIdOrKeyword(
            $this->resolveDashboardFilterInput($request, ['customer_id', 'customer', 'customer_name'])
        );
        [$referrerId, $referrerKeyword] = $this->resolveDashboardIdOrKeyword(
            $this->resolveDashboardFilterInput($request, ['affiliate_referrer_id', 'referrer_id'])
        );
        [$linkId, $linkKeyword] = $this->resolveDashboardIdOrKeyword(
            $this->resolveDashboardFilterInput($request, ['affiliate_link_id', 'link_id'])
        );
        [$beneficiaryId, $beneficiaryKeyword] = $this->resolveDashboardIdOrKeyword(
            $this->resolveDashboardFilterInput($request, ['beneficiary_id', 'beneficiary'])
        );
        [$productId, $productKeyword] = $this->resolveDashboardIdOrKeyword(
            $this->resolveDashboardFilterInput($request, ['product_id', 'product', 'product_name'])
        );

        $commissionRecordStatus = $this->normalizeDashboardCommissionStatus(
            $request->input('commission_record_status', $request->input('commission_status'))
        );

        $orderCommissionStatus = $this->normalizeDashboardCommissionStatus(
            $request->input('order_commission_status')
        );

        return [
            'from_date' => $this->resolveDashboardDateInput($request, ['from_date', 'start_date', 'date_from']),
            'to_date' => $this->resolveDashboardDateInput($request, ['to_date', 'end_date', 'date_to']),
            'order_identifier' => $orderIdentifier !== '' ? $orderIdentifier : null,
            'search' => $search !== '' ? $search : null,
            'customer_id' => $customerId,
            'customer_keyword' => $customerKeyword,
            'affiliate_referrer_id' => $referrerId,
            'affiliate_referrer_keyword' => $referrerKeyword,
            'affiliate_link_id' => $linkId,
            'affiliate_link_keyword' => $linkKeyword,
            'beneficiary_id' => $beneficiaryId,
            'beneficiary_keyword' => $beneficiaryKeyword,
            'product_id' => $productId,
            'product_keyword' => $productKeyword,
            'order_status' => ($value = trim((string) $request->input('order_status', ''))) !== '' ? strtolower($value) : null,
            'payment_status' => ($value = trim((string) $request->input('payment_status', ''))) !== '' ? strtolower($value) : null,
            'order_commission_status' => $orderCommissionStatus,
            'commission_record_status' => $commissionRecordStatus,
        ];
    }

    protected function normalizeDashboardSegment(array $segment): array
    {
        $totalOrders = (int) ($segment['total_orders'] ?? 0);
        $totalUsers = (int) ($segment['total_users'] ?? 0);
        $totalAmount = (float) ($segment['total_order_amount'] ?? 0);
        $paidOrders = (int) ($segment['paid_orders'] ?? 0);
        $unpaidOrders = (int) ($segment['unpaid_orders'] ?? 0);
        $paidAmount = (float) ($segment['paid_order_amount'] ?? 0);
        $unpaidAmount = (float) ($segment['unpaid_order_amount'] ?? 0);

        $segment['total_amount'] = $totalAmount;
        $segment['paid_amount'] = $paidAmount;
        $segment['unpaid_amount'] = $unpaidAmount;
        $segment['summary'] = [
            'total_orders' => $totalOrders,
            'total_users' => $totalUsers,
            'total_amount' => $totalAmount,
            'paid_orders' => $paidOrders,
            'unpaid_orders' => $unpaidOrders,
            'paid_amount' => $paidAmount,
            'unpaid_amount' => $unpaidAmount,
        ];

        return $segment;
    }

    protected function resolveDashboardDateInput(Request $request, array $keys): ?string
    {
        foreach ($keys as $key) {
            $value = trim((string) $request->input($key, ''));

            if ($value === '') {
                continue;
            }

            $timestamp = strtotime($value);

            if ($timestamp === false) {
                continue;
            }

            return date('Y-m-d', $timestamp);
        }

        return null;
    }

    protected function resolveDashboardFilterInput(Request $request, array $keys): ?string
    {
        foreach ($keys as $key) {
            if (! $request->has($key)) {
                continue;
            }

            $raw = $request->input($key);

            if (is_array($raw)) {
                continue;
            }

            $value = trim((string) $raw);

            if ($value !== '') {
                return $value;
            }
        }

        return null;
    }

    protected function resolveDashboardIdOrKeyword(?string $raw): array
    {
        if ($raw === null) {
            return [null, null];
        }

        if (ctype_digit($raw)) {
            $id = (int) $raw;

            return [$id > 0 ? $id : null, null];
        }

        return [null, $raw];
    }

    protected function normalizeDashboardCommissionStatus(mixed $status): ?string
    {
        $normalized = strtolower(trim((string) $status));

        if ($normalized === '') {
            return null;
        }

        if ($normalized === 'cancelled') {
            return 'canceled';
        }

        return $normalized;
    }

    protected function buildDashboardSegment(?string $commissionType = null, array $filters = []): array
    {
        $orderMetrics = $this->buildDashboardOrderMetrics($commissionType, $filters);
        $commissionMetrics = $this->buildDashboardCommissionMetrics($commissionType, $filters);

        return array_merge([
            'segment' => $commissionType ?: 'overall',
        ], $orderMetrics, $commissionMetrics);
    }

    protected function buildDashboardOrderMetrics(?string $commissionType = null, array $filters = []): array
    {
        $orderQuery = $this->buildDashboardOrderQuery($commissionType, $filters);

        return [
            'total_orders' => (clone $orderQuery)->count(),
            'total_users' => (clone $orderQuery)->whereNotNull('customer_id')->distinct()->count('customer_id'),
            'guest_orders' => (clone $orderQuery)->whereNull('customer_id')->count(),
            'total_order_amount' => (float) (clone $orderQuery)->sum('total'),
            'paid_orders' => (clone $orderQuery)->where('payment_status', 'paid')->count(),
            'unpaid_orders' => (clone $orderQuery)->where(function ($query): void {
                $query->where('payment_status', 'unpaid')->orWhereNull('payment_status');
            })->count(),
            'refunded_orders' => (clone $orderQuery)->where('payment_status', 'refunded')->count(),
            'paid_order_amount' => (float) (clone $orderQuery)->where('payment_status', 'paid')->sum('total'),
            'unpaid_order_amount' => (float) (clone $orderQuery)->where(function ($query): void {
                $query->where('payment_status', 'unpaid')->orWhereNull('payment_status');
            })->sum('total'),
            'refunded_order_amount' => (float) (clone $orderQuery)->where('payment_status', 'refunded')->sum('total'),
            'pending_orders' => (clone $orderQuery)->where('status', 'pending')->count(),
            'confirmed_orders' => (clone $orderQuery)->where('status', 'confirmed')->count(),
            'processing_orders' => (clone $orderQuery)->where('status', 'processing')->count(),
            'shipping_orders' => (clone $orderQuery)->where('status', 'shipping')->count(),
            'completed_orders' => (clone $orderQuery)->where('status', 'completed')->count(),
            'canceled_orders' => (clone $orderQuery)->where('status', 'canceled')->count(),
        ];
    }

    protected function buildDashboardCommissionMetrics(?string $commissionType = null, array $filters = []): array
    {
        $query = $this->buildDashboardCommissionQuery($commissionType, $filters);
        $statusList = ['pending', 'approved', 'canceled', 'rejected', 'paid'];
        $statusMetrics = [];

        foreach ($statusList as $status) {
            $statusMetrics[$status] = [
                'records' => (clone $query)->where('status', $status)->count(),
                'amount' => (float) (clone $query)->where('status', $status)->sum('commission_amount'),
            ];
        }

        return [
            'commission_records' => (clone $query)->count(),
            'total_affiliates' => (clone $query)->whereNotNull('beneficiary_id')->distinct()->count('beneficiary_id'),
            'total_commission_amount' => (float) (clone $query)->sum('commission_amount'),
            'pending_commissions' => (float) ($statusMetrics['pending']['amount'] ?? 0),
            'approved_commissions' => (float) ($statusMetrics['approved']['amount'] ?? 0),
            'canceled_commissions' => (float) ($statusMetrics['canceled']['amount'] ?? 0),
            'rejected_commissions' => (float) ($statusMetrics['rejected']['amount'] ?? 0),
            'paid_commissions' => (float) ($statusMetrics['paid']['amount'] ?? 0),
            'pending_commission_records' => (int) ($statusMetrics['pending']['records'] ?? 0),
            'approved_commission_records' => (int) ($statusMetrics['approved']['records'] ?? 0),
            'canceled_commission_records' => (int) ($statusMetrics['canceled']['records'] ?? 0),
            'rejected_commission_records' => (int) ($statusMetrics['rejected']['records'] ?? 0),
            'paid_commission_records' => (int) ($statusMetrics['paid']['records'] ?? 0),
            'status_breakdown' => $statusMetrics,
        ];
    }

    protected function buildDashboardOrderQuery(?string $commissionType = null, array $filters = []): Builder
    {
        $query = MerOrder::query()
            ->whereIn('id', $this->buildDashboardOrderFilterSubQuery($filters));

        $commissionOrderQuery = $this->buildDashboardCommissionQuery($commissionType, $filters)
            ->select('order_id')
            ->whereNotNull('order_id');

        if ($commissionType !== null || $this->hasDashboardCommissionFilter($filters)) {
            $query->whereIn('id', $commissionOrderQuery);

            return $query;
        }

        $query->where(function (Builder $builder) use ($commissionOrderQuery): void {
            $builder
                ->whereNotNull('affiliate_referrer_id')
                ->orWhereNotNull('affiliate_link_id')
                ->orWhere(function (Builder $referralQuery): void {
                    $referralQuery
                        ->whereNotNull('referral_code')
                        ->where('referral_code', '!=', '');
                })
                ->orWhereIn('id', $commissionOrderQuery);
        });

        return $query;
    }

    protected function hasDashboardCommissionFilter(array $filters): bool
    {
        return ! empty($filters['beneficiary_id']) || ! empty($filters['commission_record_status']);
    }

    protected function buildDashboardCommissionQuery(?string $commissionType = null, array $filters = []): Builder
    {
        $query = MerAffiliateCommission::query()
            ->whereNotNull('order_id')
            ->whereIn('order_id', $this->buildDashboardOrderFilterSubQuery($filters));

        if ($commissionType) {
            $this->applyCommissionTypeFilter($query, $commissionType);
        }

        if (! empty($filters['beneficiary_id'])) {
            $query->where('beneficiary_id', (int) $filters['beneficiary_id']);
        }

        if (! empty($filters['commission_record_status'])) {
            $query->where('status', (string) $filters['commission_record_status']);
        }

        return $query;
    }

    protected function buildDashboardOrderFilterSubQuery(array $filters): Builder
    {
        $query = MerOrder::query()->select('id');
        $this->applyDashboardOrderFilters($query, $filters);

        return $query;
    }

    protected function applyDashboardOrderFilters(Builder $query, array $filters): void
    {
        if (! empty($filters['from_date'])) {
            $query->whereDate('created_at', '>=', (string) $filters['from_date']);
        }

        if (! empty($filters['to_date'])) {
            $query->whereDate('created_at', '<=', (string) $filters['to_date']);
        }

        if (! empty($filters['customer_id'])) {
            $query->where('customer_id', (int) $filters['customer_id']);
        }

        if (! empty($filters['customer_keyword'])) {
            $keyword = (string) $filters['customer_keyword'];
            $normalized = strtoupper($keyword);

            $query->where(function (Builder $builder) use ($keyword, $normalized): void {
                $builder
                    ->where('customer_name', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_email', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_phone', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalized . '%')
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($keyword, $normalized): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $keyword . '%')
                            ->orWhere('first_name', 'like', '%' . $keyword . '%')
                            ->orWhere('last_name', 'like', '%' . $keyword . '%')
                            ->orWhere('referral_code', 'like', '%' . $normalized . '%');
                    });
            });
        }

        if (! empty($filters['affiliate_referrer_id'])) {
            $query->where('affiliate_referrer_id', (int) $filters['affiliate_referrer_id']);
        }

        if (! empty($filters['affiliate_referrer_keyword'])) {
            $keyword = (string) $filters['affiliate_referrer_keyword'];
            $normalized = strtoupper($keyword);

            $query->whereHas('affiliateReferrer', function (Builder $referrerQuery) use ($keyword, $normalized): void {
                $referrerQuery
                    ->where('email', 'like', '%' . $keyword . '%')
                    ->orWhere('first_name', 'like', '%' . $keyword . '%')
                    ->orWhere('last_name', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalized . '%');
            });
        }

        if (! empty($filters['affiliate_link_id'])) {
            $query->where('affiliate_link_id', (int) $filters['affiliate_link_id']);
        }

        if (! empty($filters['affiliate_link_keyword'])) {
            $keyword = (string) $filters['affiliate_link_keyword'];
            $normalized = strtoupper($keyword);

            $query->whereHas('affiliateLink', function (Builder $linkQuery) use ($keyword, $normalized): void {
                $linkQuery
                    ->where('name', 'like', '%' . $keyword . '%')
                    ->orWhere('slug', 'like', '%' . $keyword . '%')
                    ->orWhere('short_code', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalized . '%')
                    ->orWhere('coupon_code', 'like', '%' . $keyword . '%');
            });
        }

        if (! empty($filters['order_status'])) {
            $query->where('status', (string) $filters['order_status']);
        }

        if (! empty($filters['payment_status'])) {
            $query->where('payment_status', (string) $filters['payment_status']);
        }

        if (! empty($filters['order_commission_status'])) {
            $query->where('commission_status', (string) $filters['order_commission_status']);
        }

        if (! empty($filters['product_id'])) {
            $query->whereIn('id', MerOrderItem::query()
                ->select('order_id')
                ->where('product_id', (int) $filters['product_id']));
        }

        if (! empty($filters['product_keyword'])) {
            $keyword = (string) $filters['product_keyword'];

            $query->whereIn('id', MerOrderItem::query()
                ->select('order_id')
                ->where(function (Builder $itemQuery) use ($keyword): void {
                    $itemQuery
                        ->where('product_name', 'like', '%' . $keyword . '%')
                        ->orWhere('product_sku', 'like', '%' . $keyword . '%')
                        ->orWhereHas('product', function (Builder $productQuery) use ($keyword): void {
                            $productQuery
                                ->where('name', 'like', '%' . $keyword . '%')
                                ->orWhere('sku', 'like', '%' . $keyword . '%')
                                ->orWhere('slug', 'like', '%' . $keyword . '%');
                        });
                }));
        }

        if (! empty($filters['order_identifier'])) {
            $identifier = (string) $filters['order_identifier'];

            $query->where(function (Builder $builder) use ($identifier): void {
                if (ctype_digit($identifier)) {
                    $builder->where('id', (int) $identifier)->orWhere('order_code', $identifier);

                    return;
                }

                $builder->where('order_code', $identifier);
            });
        }

        if (! empty($filters['search'])) {
            $keyword = (string) $filters['search'];
            $normalized = strtoupper($keyword);

            $query->where(function (Builder $builder) use ($keyword, $normalized): void {
                $builder
                    ->where('order_code', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_name', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_email', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_phone', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalized . '%');
            });
        }
    }

    protected function buildDashboardFilterOptions(array $filters): array
    {
        $customerSearch = trim((string) ($filters['customer_keyword'] ?? $filters['search'] ?? ''));
        $productSearch = trim((string) ($filters['product_keyword'] ?? $filters['search'] ?? ''));

        $customersQuery = MerCustomer::query()
            ->select(['id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status', 'updated_at'])
            ->latest('updated_at')
            ->limit($customerSearch === '' ? 40 : 80);

        if ($customerSearch !== '') {
            $normalized = strtoupper($customerSearch);

            $customersQuery->where(function (Builder $query) use ($customerSearch, $normalized): void {
                $query
                    ->where('email', 'like', '%' . $customerSearch . '%')
                    ->orWhere('first_name', 'like', '%' . $customerSearch . '%')
                    ->orWhere('last_name', 'like', '%' . $customerSearch . '%')
                    ->orWhere('phone_number', 'like', '%' . $customerSearch . '%')
                    ->orWhere('referral_code', 'like', '%' . $normalized . '%');
            });
        }

        $customers = $customersQuery->get()
            ->map(function (MerCustomer $customer): array {
                $fullName = trim((string) ($customer->full_name ?? ''));

                return [
                    'id' => (int) $customer->id,
                    'label' => $fullName !== '' ? $fullName : ((string) $customer->email ?: ('Customer #' . (int) $customer->id)),
                    'full_name' => $fullName,
                    'email' => (string) ($customer->email ?? ''),
                    'referral_code' => (string) ($customer->referral_code ?? ''),
                    'affiliate_status' => (string) ($customer->affiliate_status ?? ''),
                ];
            });

        if (! empty($filters['customer_id'])) {
            $selectedCustomerId = (int) $filters['customer_id'];

            if (! $customers->contains(fn (array $item): bool => (int) ($item['id'] ?? 0) === $selectedCustomerId)) {
                $selectedCustomer = MerCustomer::query()
                    ->find($selectedCustomerId, ['id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status']);

                if ($selectedCustomer) {
                    $fullName = trim((string) ($selectedCustomer->full_name ?? ''));

                    $customers->prepend([
                        'id' => (int) $selectedCustomer->id,
                        'label' => $fullName !== '' ? $fullName : ((string) $selectedCustomer->email ?: ('Customer #' . (int) $selectedCustomer->id)),
                        'full_name' => $fullName,
                        'email' => (string) ($selectedCustomer->email ?? ''),
                        'referral_code' => (string) ($selectedCustomer->referral_code ?? ''),
                        'affiliate_status' => (string) ($selectedCustomer->affiliate_status ?? ''),
                    ]);
                }
            }
        }

        $productsQuery = MerProduct::query()
            ->select(['id', 'name', 'sku', 'slug', 'status', 'updated_at'])
            ->latest('updated_at')
            ->limit($productSearch === '' ? 40 : 80);

        if ($productSearch !== '') {
            $productsQuery->where(function (Builder $query) use ($productSearch): void {
                $query
                    ->where('name', 'like', '%' . $productSearch . '%')
                    ->orWhere('sku', 'like', '%' . $productSearch . '%')
                    ->orWhere('slug', 'like', '%' . $productSearch . '%');
            });
        }

        $products = $productsQuery->get()
            ->map(fn (MerProduct $product): array => [
                'id' => (int) $product->id,
                'label' => (string) ($product->name ?: ('Product #' . (int) $product->id)),
                'name' => (string) ($product->name ?? ''),
                'sku' => (string) ($product->sku ?? ''),
                'slug' => (string) ($product->slug ?? ''),
                'status' => (string) ($product->status ?? ''),
            ]);

        if (! empty($filters['product_id'])) {
            $selectedProductId = (int) $filters['product_id'];

            if (! $products->contains(fn (array $item): bool => (int) ($item['id'] ?? 0) === $selectedProductId)) {
                $selectedProduct = MerProduct::query()
                    ->find($selectedProductId, ['id', 'name', 'sku', 'slug', 'status']);

                if ($selectedProduct) {
                    $products->prepend([
                        'id' => (int) $selectedProduct->id,
                        'label' => (string) ($selectedProduct->name ?: ('Product #' . (int) $selectedProduct->id)),
                        'name' => (string) ($selectedProduct->name ?? ''),
                        'sku' => (string) ($selectedProduct->sku ?? ''),
                        'slug' => (string) ($selectedProduct->slug ?? ''),
                        'status' => (string) ($selectedProduct->status ?? ''),
                    ]);
                }
            }
        }

        return [
            'customers' => $customers
                ->unique(fn (array $item): int => (int) ($item['id'] ?? 0))
                ->values()
                ->all(),
            'products' => $products
                ->unique(fn (array $item): int => (int) ($item['id'] ?? 0))
                ->values()
                ->all(),
        ];
    }

    protected function resolveOrderByIdentifier(string $identifier): ?MerOrder
    {
        $identifier = trim($identifier);

        if ($identifier === '') {
            return null;
        }

        $query = MerOrder::query();

        if (ctype_digit($identifier)) {
            $orderById = (clone $query)->find((int) $identifier);

            if ($orderById) {
                return $orderById;
            }
        }

        return $query->where('order_code', $identifier)->first();
    }

    protected function resolveRootCustomerForNetwork(int $rootCustomerId): ?MerCustomer
    {
        if ($rootCustomerId > 0) {
            return MerCustomer::query()->find($rootCustomerId);
        }

        return MerCustomer::query()
            ->where('affiliate_status', 'active')
            ->whereIn('role', ['affiliate', 'admin'])
            ->orderBy('id')
            ->first();
    }

    protected function resolveAllRootCustomersForNetwork(): Collection
    {
        $columns = [
            'id',
            'parent_id',
            'first_name',
            'last_name',
            'email',
            'referral_code',
            'affiliate_status',
            'role',
            'path',
            'created_at',
        ];
        $table = (new MerCustomer())->getTable();

        $topRoots = MerCustomer::query()
            ->whereNull('parent_id')
            ->orderBy('id')
            ->get($columns);

        $orphanRoots = MerCustomer::query()
            ->whereNotNull('parent_id')
            ->whereNotExists(function ($query) use ($table): void {
                $query
                    ->selectRaw('1')
                    ->from($table . ' as parent_customer')
                    ->whereColumn('parent_customer.id', $table . '.parent_id');
            })
            ->orderBy('id')
            ->get($columns);

        $roots = $topRoots
            ->concat($orphanRoots)
            ->unique(static fn (MerCustomer $customer): int => (int) $customer->id)
            ->values();

        if ($roots->isNotEmpty()) {
            return $roots;
        }

        return MerCustomer::query()
            ->where('affiliate_status', 'active')
            ->whereIn('role', ['affiliate', 'admin'])
            ->orderBy('id')
            ->get($columns);
    }

    protected function buildAllRootsNetworkTreePayload(
        AffiliateService $affiliateService,
        int $depth,
        string $search,
        int $targetId
    ): ?array {
        $roots = $this->resolveAllRootCustomersForNetwork();

        if ($roots->isEmpty()) {
            return null;
        }

        $columns = [
            'id',
            'parent_id',
            'first_name',
            'last_name',
            'email',
            'referral_code',
            'affiliate_status',
            'role',
            'path',
            'created_at',
        ];
        $rootsById = $roots->keyBy(static fn (MerCustomer $root): int => (int) $root->id);
        $distanceExpression = $this->buildCustomerPathDistanceSqlExpression();
        $nodesById = [];

        foreach ($roots as $branchRoot) {
            $branchRootId = (int) $branchRoot->id;
            $branchRootPath = (string) ($branchRoot->path ?: '');
            $rootSearchable = implode(' ', [
                (string) ($branchRoot->full_name ?: ''),
                (string) ($branchRoot->email ?: ''),
                (string) ($branchRoot->referral_code ?: ''),
            ]);
            $shouldIncludeRoot = $search === '' || stripos($rootSearchable, $search) !== false;

            $query = MerCustomer::query()
                ->where('path', 'like', '%|' . $branchRootId . '|%')
                ->where('id', '!=', $branchRootId)
                ->whereRaw($distanceExpression . ' <= ?', [$branchRootPath, $branchRootPath, $depth])
                ->latest('created_at');

            if ($search !== '') {
                $query->where(function ($builder) use ($search): void {
                    $builder
                        ->where('email', 'like', '%' . $search . '%')
                        ->orWhere('first_name', 'like', '%' . $search . '%')
                        ->orWhere('last_name', 'like', '%' . $search . '%')
                        ->orWhere('referral_code', 'like', '%' . $search . '%');
                });
            }

            $branchNodes = $query->limit(2000)->get($columns);

            if ($branchNodes->isNotEmpty()) {
                $shouldIncludeRoot = true;
            }

            if ($shouldIncludeRoot) {
                $nodesById[$branchRootId] = $branchRoot;
            }

            foreach ($branchNodes as $item) {
                $nodesById[(int) $item->id] = $item;
            }
        }

        $nodes = collect($nodesById)
            ->filter(static fn ($item): bool => $item instanceof MerCustomer)
            ->values();

        $maxCustomerId = (int) max(
            (int) ($roots->max('id') ?? 0),
            (int) ($nodes->max('id') ?? 0)
        );
        $virtualRootId = $maxCustomerId + 1;
        $virtualRoot = [
            'id' => $virtualRootId,
            'parent_id' => null,
            'full_name' => 'Toàn hệ thống Affiliate',
            'email' => '',
            'referral_code' => '',
            'affiliate_status' => 'active',
            'role' => 'system',
            'created_at' => now()->toIso8601String(),
        ];

        $lineage = [];

        if ($targetId > 0) {
            $targetNode = $nodes->first(
                static fn (MerCustomer $item): bool => (int) $item->id === $targetId
            );

            if ($targetNode instanceof MerCustomer) {
                $targetRoot = $this->resolveNetworkRootForCustomer($targetNode, $rootsById, $affiliateService);

                if ($targetRoot instanceof MerCustomer) {
                    $lineage = $this->buildLineageForRoot($targetRoot, $targetNode, $affiliateService);
                    array_unshift($lineage, [
                        'id' => $virtualRootId,
                        'parent_id' => null,
                        'full_name' => (string) ($virtualRoot['full_name'] ?? ''),
                        'email' => '',
                        'referral_code' => '',
                        'role' => 'system',
                        'affiliate_status' => 'active',
                        'level_distance' => 0,
                        'joined_at' => null,
                    ]);
                }
            }
        }

        $mappedNodes = $nodes
            ->map(function (MerCustomer $item) use ($affiliateService, $rootsById): array {
                $branchRoot = $this->resolveNetworkRootForCustomer($item, $rootsById, $affiliateService);
                $branchRootDepth = $branchRoot instanceof MerCustomer
                    ? count($affiliateService->parsePathSegments((string) ($branchRoot->path ?: '')))
                    : 0;

                return $this->mapNetworkNode($item, $affiliateService, $branchRootDepth);
            })
            ->values()
            ->all();

        return [
            'root' => $virtualRoot,
            'summary' => [
                'depth' => $depth,
                'total_nodes' => count($mappedNodes),
                'all_roots' => true,
                'root_nodes' => $roots->count(),
            ],
            'nodes' => $mappedNodes,
            'lineage' => $lineage,
        ];
    }

    protected function resolveNetworkRootForCustomer(
        MerCustomer $customer,
        Collection $rootsById,
        AffiliateService $affiliateService
    ): ?MerCustomer {
        $selfRoot = $rootsById->get((int) $customer->id);

        if ($selfRoot instanceof MerCustomer) {
            return $selfRoot;
        }

        $pathIds = $affiliateService->parsePathSegments((string) $customer->path);
        $pathIds[] = (int) $customer->id;

        foreach ($pathIds as $pathId) {
            $candidateRoot = $rootsById->get((int) $pathId);

            if ($candidateRoot instanceof MerCustomer) {
                return $candidateRoot;
            }
        }

        $parentRoot = $rootsById->get((int) $customer->parent_id);

        return $parentRoot instanceof MerCustomer ? $parentRoot : null;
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
                $customer = $customers->get($id);

                if (! $customer) {
                    return null;
                }

                return $this->mapNetworkNode($customer, $affiliateService, $rootDepth);
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function buildLineageForCustomer(MerCustomer $customer, AffiliateService $affiliateService): array
    {
        $lineageIds = $affiliateService->parsePathSegments((string) $customer->path);
        $lineageIds[] = (int) $customer->id;
        $lineageIds = array_values(array_unique(array_filter($lineageIds)));

        if ($lineageIds === []) {
            return [];
        }

        $members = MerCustomer::query()
            ->whereIn('id', $lineageIds)
            ->get(['id', 'parent_id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status', 'role', 'path', 'created_at'])
            ->keyBy('id');
        $targetId = (int) $lineageIds[array_key_last($lineageIds)];

        return collect($lineageIds)
            ->values()
            ->map(function (int $memberId, int $index) use ($members, $targetId): ?array {
                $member = $members->get($memberId);

                if (! $member) {
                    return null;
                }

                return [
                    'id' => (int) $member->id,
                    'parent_id' => $member->parent_id ? (int) $member->parent_id : null,
                    'full_name' => (string) ($member->full_name ?: ''),
                    'email' => (string) ($member->email ?: ''),
                    'referral_code' => (string) ($member->referral_code ?: ''),
                    'role' => (string) ($member->role ?: ''),
                    'affiliate_status' => (string) ($member->affiliate_status ?: ''),
                    'level_from_root' => $index,
                    'joined_at' => $member->created_at?->toIso8601String(),
                    'is_target_customer' => (int) $member->id === $targetId,
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function transformOrderLookup(MerOrder $order, AffiliateService $affiliateService, bool $includeTrace): array
    {
        $order->loadMissing([
            'customer:id,first_name,last_name,email,referral_code,parent_id,path,affiliate_status,role,status',
            'affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,status',
            'affiliateLink:id,name,short_code,referral_code,customer_id',
        ]);

        $effectiveReferralCode = $this->resolveOrderEffectiveReferralCode($order);
        $trace = $includeTrace ? $affiliateService->buildOrderCommissionTrace($order) : null;

        return [
            'id' => (int) $order->id,
            'order_code' => (string) $order->order_code,
            'total' => (float) $order->total,
            'status' => (string) ($order->status ?: ''),
            'payment_status' => (string) ($order->payment_status ?: ''),
            'commission_status' => (string) ($order->commission_status ?: ''),
            'commission_notes' => (string) ($order->commission_notes ?: ''),
            'created_at' => $order->created_at?->toIso8601String(),
            'customer' => [
                'id' => $order->customer_id ? (int) $order->customer_id : null,
                'name' => (string) ($order->customer_name ?: ''),
                'email' => (string) ($order->customer_email ?: ''),
                'phone' => (string) ($order->customer_phone ?: ''),
                'affiliate_status' => (string) ($order->customer?->affiliate_status ?: ''),
                'referral_code' => (string) ($order->customer?->referral_code ?: ''),
            ],
            'affiliate' => [
                'referral_code' => (string) ($order->referral_code ?: ''),
                'effective_referral_code' => (string) ($effectiveReferralCode ?: ''),
                'affiliate_referrer_id' => $order->affiliate_referrer_id ? (int) $order->affiliate_referrer_id : null,
                'affiliate_referrer' => $order->affiliateReferrer ? [
                    'id' => (int) $order->affiliateReferrer->id,
                    'full_name' => (string) ($order->affiliateReferrer->full_name ?: ''),
                    'email' => (string) ($order->affiliateReferrer->email ?: ''),
                    'referral_code' => (string) ($order->affiliateReferrer->referral_code ?: ''),
                    'affiliate_status' => (string) ($order->affiliateReferrer->affiliate_status ?: ''),
                ] : null,
                'affiliate_link_id' => $order->affiliate_link_id ? (int) $order->affiliate_link_id : null,
                'affiliate_link' => $order->affiliateLink ? [
                    'id' => (int) $order->affiliateLink->id,
                    'name' => (string) ($order->affiliateLink->name ?: ''),
                    'short_code' => (string) ($order->affiliateLink->short_code ?: ''),
                    'referral_code' => (string) ($order->affiliateLink->referral_code ?: ''),
                ] : null,
            ],
            'lineage' => $order->customer instanceof MerCustomer
                ? $this->buildLineageForCustomer($order->customer, $affiliateService)
                : [],
            'trace' => $trace,
        ];
    }

    protected function resolveOrderEffectiveReferralCode(MerOrder $order): ?string
    {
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

    protected function resolveAffiliateReportTargets(string $keyword, int $limit): Collection
    {
        $keyword = trim($keyword);

        if ($keyword === '') {
            return collect();
        }

        $normalizedKeyword = $this->normalizeVietnameseKeyword($keyword);
        $referralKeyword = $this->normalizeReferralKeyword($keyword);
        $fullNameExpression = "CONCAT(TRIM(COALESCE(first_name, '')), ' ', TRIM(COALESCE(last_name, '')))";
        $normalizedFullNameExpression = $this->buildVietnameseInsensitiveSqlExpression($fullNameExpression);

        $customerMatchedIds = MerCustomer::query()
            ->select('id')
            ->where(function (Builder $builder) use ($keyword, $normalizedKeyword, $referralKeyword, $fullNameExpression, $normalizedFullNameExpression): void {
                $builder
                    ->where('email', 'like', '%' . $keyword . '%')
                    ->orWhere('phone_number', 'like', '%' . $keyword . '%')
                    ->orWhere('first_name', 'like', '%' . $keyword . '%')
                    ->orWhere('last_name', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $referralKeyword . '%')
                    ->orWhereRaw($fullNameExpression . ' like ?', ['%' . $keyword . '%']);

                if ($normalizedKeyword !== '') {
                    $builder->orWhereRaw($normalizedFullNameExpression . ' like ?', ['%' . $normalizedKeyword . '%']);
                }
            })
            ->latest('updated_at')
            ->limit(max(200, $limit * 40))
            ->pluck('id')
            ->map(static fn ($id): int => (int) $id)
            ->values()
            ->all();

        if (ctype_digit($keyword)) {
            array_unshift($customerMatchedIds, (int) $keyword);
        }

        $normalizedOrderCustomerName = $this->buildVietnameseInsensitiveSqlExpression('customer_name');

        $orderMatchesQuery = MerOrder::query()
            ->select(['id', 'customer_id', 'affiliate_referrer_id'])
            ->where(function (Builder $builder) use ($keyword, $normalizedKeyword, $referralKeyword, $normalizedOrderCustomerName): void {
                $builder
                    ->where('order_code', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_name', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_email', 'like', '%' . $keyword . '%')
                    ->orWhere('customer_phone', 'like', '%' . $keyword . '%')
                    ->orWhere('referral_code', 'like', '%' . $referralKeyword . '%');

                if ($normalizedKeyword !== '') {
                    $builder->orWhereRaw($normalizedOrderCustomerName . ' like ?', ['%' . $normalizedKeyword . '%']);
                }
            });

        if (ctype_digit($keyword)) {
            $orderMatchesQuery->orWhere('id', (int) $keyword);
        }

        $orderMatches = $orderMatchesQuery
            ->latest('created_at')
            ->limit(max(200, $limit * 60))
            ->get();

        $orderRelatedIds = $orderMatches
            ->flatMap(static fn (MerOrder $order): array => [
                (int) ($order->customer_id ?? 0),
                (int) ($order->affiliate_referrer_id ?? 0),
            ])
            ->filter(static fn ($id): bool => (int) $id > 0)
            ->map(static fn ($id): int => (int) $id)
            ->values()
            ->all();

        $candidateIds = array_values(array_unique(array_merge($customerMatchedIds, $orderRelatedIds)));

        if ($candidateIds === []) {
            return collect();
        }

        $customersById = MerCustomer::query()
            ->whereIn('id', $candidateIds)
            ->get($this->affiliateReportCustomerSelectColumns())
            ->keyBy('id');

        return collect($candidateIds)
            ->map(static fn (int $id): ?MerCustomer => $customersById->get($id))
            ->filter(static fn ($customer): bool => $customer instanceof MerCustomer)
            ->unique(static fn (MerCustomer $customer): int => (int) $customer->id)
            ->take($limit)
            ->values();
    }

    protected function buildAffiliateNetworkReportForTarget(
        MerCustomer $target,
        AffiliateService $affiliateService,
        int $depth,
        int $maxNodes,
        int $ordersLimit
    ): array {
        $columns = $this->affiliateReportCustomerSelectColumns();
        $target = $target->fresh($columns) ?: $target;
        $targetId = (int) $target->id;
        $targetPathDepth = count($affiliateService->parsePathSegments((string) $target->path));
        $targetPathIds = $affiliateService->parsePathSegments((string) $target->path);
        $rootId = (int) ($targetPathIds[0] ?? $targetId);

        $root = MerCustomer::query()->find($rootId, $columns);

        if (! $root instanceof MerCustomer) {
            $root = $target;
            $rootId = $targetId;
        }

        $rootPath = (string) ($root->path ?: '');
        $rootDepth = count($affiliateService->parsePathSegments($rootPath));
        $targetDistanceFromRoot = max(0, $targetPathDepth - $rootDepth);
        $effectiveDepth = max($depth, $targetDistanceFromRoot);
        $distanceExpression = $this->buildCustomerPathDistanceSqlExpression();

        $nodes = MerCustomer::query()
            ->where(function (Builder $builder) use ($rootId): void {
                $builder
                    ->where('id', $rootId)
                    ->orWhere('path', 'like', '%|' . $rootId . '|%');
            })
            ->whereRaw($distanceExpression . ' >= 0', [$rootPath, $rootPath])
            ->whereRaw($distanceExpression . ' <= ?', [$rootPath, $rootPath, $effectiveDepth])
            ->orderBy('id')
            ->limit($maxNodes)
            ->get($columns);

        if (! $nodes->contains(static fn (MerCustomer $item): bool => (int) $item->id === $rootId)) {
            $nodes->prepend($root);
        }

        if (! $nodes->contains(static fn (MerCustomer $item): bool => (int) $item->id === $targetId)) {
            $nodes->push($target);
        }

        $nodes = $nodes
            ->unique(static fn (MerCustomer $item): int => (int) $item->id)
            ->values();

        $lineage = $this->buildLineageForRoot($root, $target, $affiliateService);
        $lineageIds = collect($lineage)
            ->pluck('id')
            ->map(static fn ($id): int => (int) $id)
            ->values()
            ->all();

        $directMembers = $nodes
            ->filter(static fn (MerCustomer $member): bool => (int) $member->parent_id === $targetId)
            ->values();

        $indirectMembers = $nodes
            ->filter(function (MerCustomer $member) use ($targetId, $affiliateService): bool {
                if ((int) $member->id === $targetId || (int) $member->parent_id === $targetId) {
                    return false;
                }

                return in_array($targetId, $affiliateService->parsePathSegments((string) $member->path), true);
            })
            ->values();

        $descendantMembers = $directMembers
            ->concat($indirectMembers)
            ->unique(static fn (MerCustomer $member): int => (int) $member->id)
            ->values();

        $allMemberIds = collect([$targetId])
            ->merge($descendantMembers->pluck('id')->map(static fn ($id): int => (int) $id))
            ->filter(static fn ($id): bool => (int) $id > 0)
            ->unique()
            ->values();

        $orderDatasets = $this->loadAffiliateNetworkOrderDatasets($allMemberIds, $ordersLimit);
        $purchasedStats = $orderDatasets['purchased_stats'];
        $referredStats = $orderDatasets['referred_stats'];
        $purchasedOrdersByCustomer = $orderDatasets['purchased_orders_by_customer'];
        $referredOrdersByReferrer = $orderDatasets['referred_orders_by_referrer'];

        $targetMemberReport = $this->mapAffiliateReportMember(
            $target,
            'target',
            $affiliateService,
            $rootDepth,
            $targetPathDepth,
            $purchasedStats,
            $referredStats,
            $purchasedOrdersByCustomer,
            $referredOrdersByReferrer,
            $ordersLimit
        );

        $directMemberReports = $directMembers
            ->map(fn (MerCustomer $member): array => $this->mapAffiliateReportMember(
                $member,
                'direct',
                $affiliateService,
                $rootDepth,
                $targetPathDepth,
                $purchasedStats,
                $referredStats,
                $purchasedOrdersByCustomer,
                $referredOrdersByReferrer,
                $ordersLimit
            ))
            ->values()
            ->all();

        $indirectMemberReports = $indirectMembers
            ->map(fn (MerCustomer $member): array => $this->mapAffiliateReportMember(
                $member,
                'indirect',
                $affiliateService,
                $rootDepth,
                $targetPathDepth,
                $purchasedStats,
                $referredStats,
                $purchasedOrdersByCustomer,
                $referredOrdersByReferrer,
                $ordersLimit
            ))
            ->values()
            ->all();

        $nodesReport = $nodes
            ->map(function (MerCustomer $member) use ($affiliateService, $rootDepth, $targetPathDepth, $rootId, $targetId, $lineageIds): array {
                $memberPathSegments = $affiliateService->parsePathSegments((string) $member->path);
                $relationType = 'branch';

                if ((int) $member->id === $targetId) {
                    $relationType = 'target';
                } elseif ((int) $member->id === $rootId) {
                    $relationType = 'root';
                } elseif ((int) $member->parent_id === $targetId) {
                    $relationType = 'direct';
                } elseif (in_array($targetId, $memberPathSegments, true)) {
                    $relationType = 'indirect';
                } elseif (in_array((int) $member->id, $lineageIds, true)) {
                    $relationType = 'upline';
                }

                return array_merge(
                    $this->mapAffiliateReportNodeBasic($member, $affiliateService, $rootDepth, $targetPathDepth),
                    ['relation_type' => $relationType]
                );
            })
            ->values()
            ->all();

        $targetOrderSummary = $this->buildAffiliateOrderSummaryForMembers(
            collect([$targetId]),
            $purchasedStats,
            $referredStats
        );
        $directOrderSummary = $this->buildAffiliateOrderSummaryForMembers(
            $directMembers->pluck('id'),
            $purchasedStats,
            $referredStats
        );
        $indirectOrderSummary = $this->buildAffiliateOrderSummaryForMembers(
            $indirectMembers->pluck('id'),
            $purchasedStats,
            $referredStats
        );
        $descendantOrderSummary = $this->buildAffiliateOrderSummaryForMembers(
            $descendantMembers->pluck('id'),
            $purchasedStats,
            $referredStats
        );
        $branchOrderSummary = $this->buildAffiliateOrderSummaryForMembers(
            $allMemberIds,
            $purchasedStats,
            $referredStats
        );

        return [
            'target' => $targetMemberReport,
            'hierarchy' => [
                'root' => $this->mapAffiliateReportNodeBasic($root, $affiliateService, $rootDepth, $targetPathDepth),
                'lineage_to_target' => $this->nullIfEmptyArray($lineage),
                'tree' => $this->buildAffiliateNetworkTree($nodes, $rootId, $rootDepth, $targetId, $affiliateService),
                'nodes' => $this->nullIfEmptyArray($nodesReport),
            ],
            'summary' => [
                'depth' => $effectiveDepth,
                'max_nodes' => $maxNodes,
                'nodes_count' => $nodes->count(),
                'direct_member_count' => $directMembers->count(),
                'indirect_member_count' => $indirectMembers->count(),
                'descendant_member_count' => $descendantMembers->count(),
                'orders' => [
                    'target' => $targetOrderSummary,
                    'direct_members' => $directOrderSummary,
                    'indirect_members' => $indirectOrderSummary,
                    'descendants' => $descendantOrderSummary,
                    'branch_total' => $branchOrderSummary,
                ],
                'order_detail_load' => [
                    'orders_limit_per_member' => $ordersLimit,
                    'purchased_orders_total' => (int) ($orderDatasets['purchased_orders_total'] ?? 0),
                    'purchased_orders_loaded' => (int) ($orderDatasets['purchased_orders_loaded'] ?? 0),
                    'referred_orders_total' => (int) ($orderDatasets['referred_orders_total'] ?? 0),
                    'referred_orders_loaded' => (int) ($orderDatasets['referred_orders_loaded'] ?? 0),
                    'is_truncated' => (bool) ($orderDatasets['is_truncated'] ?? false),
                ],
            ],
            'members' => [
                'direct' => $this->nullIfEmptyArray($directMemberReports),
                'indirect' => $this->nullIfEmptyArray($indirectMemberReports),
            ],
        ];
    }

    protected function mapAffiliateReportMember(
        MerCustomer $member,
        string $relationType,
        AffiliateService $affiliateService,
        int $rootDepth,
        int $targetPathDepth,
        Collection $purchasedStats,
        Collection $referredStats,
        Collection $purchasedOrdersByCustomer,
        Collection $referredOrdersByReferrer,
        int $ordersLimit
    ): array {
        $memberId = (int) $member->id;
        $purchasedStat = $purchasedStats->get($memberId);
        $referredStat = $referredStats->get($memberId);
        $memberBase = $this->mapAffiliateReportNodeBasic($member, $affiliateService, $rootDepth, $targetPathDepth);

        $memberPurchasedOrders = $purchasedOrdersByCustomer->get($memberId);

        if (! $memberPurchasedOrders instanceof Collection) {
            $memberPurchasedOrders = collect();
        }

        $memberReferredOrders = $referredOrdersByReferrer->get($memberId);

        if (! $memberReferredOrders instanceof Collection) {
            $memberReferredOrders = collect();
        }

        $purchasedDetails = $memberPurchasedOrders
            ->take($ordersLimit)
            ->map(fn (MerOrder $order): array => $this->transformAffiliateNetworkOrderDetail($order))
            ->values()
            ->all();

        $referredDetails = $memberReferredOrders
            ->take($ordersLimit)
            ->map(fn (MerOrder $order): array => $this->transformAffiliateNetworkOrderDetail($order))
            ->values()
            ->all();

        return array_merge($memberBase, [
            'relation_type' => $relationType,
            'orders' => [
                'purchased' => [
                    'total_orders' => (int) ($purchasedStat->orders_count ?? 0),
                    'total_amount' => (float) ($purchasedStat->total_amount ?? 0),
                    'details' => $this->nullIfEmptyArray($purchasedDetails),
                ],
                'referred' => [
                    'total_orders' => (int) ($referredStat->orders_count ?? 0),
                    'total_amount' => (float) ($referredStat->total_amount ?? 0),
                    'details' => $this->nullIfEmptyArray($referredDetails),
                ],
            ],
        ]);
    }

    protected function mapAffiliateReportNodeBasic(
        MerCustomer $member,
        AffiliateService $affiliateService,
        int $rootDepth,
        int $targetPathDepth
    ): array {
        $memberPathDepth = count($affiliateService->parsePathSegments((string) $member->path));

        return [
            'id' => (int) $member->id,
            'parent_id' => $member->parent_id ? (int) $member->parent_id : null,
            'full_name' => (string) ($member->full_name ?: ''),
            'email' => (string) ($member->email ?: ''),
            'phone_number' => (string) ($member->phone_number ?: ''),
            'referral_code' => (string) ($member->referral_code ?: ''),
            'role' => (string) ($member->role ?: ''),
            'affiliate_status' => (string) ($member->affiliate_status ?: ''),
            'level_from_root' => max(0, $memberPathDepth - $rootDepth),
            'level_from_target' => max(0, $memberPathDepth - $targetPathDepth),
            'joined_at' => $member->created_at?->toIso8601String(),
        ];
    }

    protected function buildAffiliateOrderSummaryForMembers(
        Collection $memberIds,
        Collection $purchasedStats,
        Collection $referredStats
    ): array {
        $memberIds = $memberIds
            ->map(static fn ($id): int => (int) $id)
            ->filter(static fn (int $id): bool => $id > 0)
            ->unique()
            ->values();

        $purchasedOrders = 0;
        $purchasedAmount = 0.0;
        $referredOrders = 0;
        $referredAmount = 0.0;

        foreach ($memberIds as $memberId) {
            $purchased = $purchasedStats->get($memberId);
            $referred = $referredStats->get($memberId);

            $purchasedOrders += (int) ($purchased->orders_count ?? 0);
            $purchasedAmount += (float) ($purchased->total_amount ?? 0);

            $referredOrders += (int) ($referred->orders_count ?? 0);
            $referredAmount += (float) ($referred->total_amount ?? 0);
        }

        return [
            'members_count' => $memberIds->count(),
            'purchased' => [
                'total_orders' => $purchasedOrders,
                'total_amount' => round($purchasedAmount, 2),
            ],
            'referred' => [
                'total_orders' => $referredOrders,
                'total_amount' => round($referredAmount, 2),
            ],
            'combined' => [
                'total_orders' => $purchasedOrders + $referredOrders,
                'total_amount' => round($purchasedAmount + $referredAmount, 2),
            ],
        ];
    }

    protected function loadAffiliateNetworkOrderDatasets(Collection $memberIds, int $ordersLimit): array
    {
        $memberIds = $memberIds
            ->map(static fn ($id): int => (int) $id)
            ->filter(static fn (int $id): bool => $id > 0)
            ->unique()
            ->values();

        $emptyCollection = collect();

        if ($memberIds->isEmpty()) {
            return [
                'purchased_stats' => $emptyCollection,
                'referred_stats' => $emptyCollection,
                'purchased_orders_by_customer' => $emptyCollection,
                'referred_orders_by_referrer' => $emptyCollection,
                'purchased_orders_total' => 0,
                'purchased_orders_loaded' => 0,
                'referred_orders_total' => 0,
                'referred_orders_loaded' => 0,
                'is_truncated' => false,
            ];
        }

        $ids = $memberIds->all();

        $purchasedStats = MerOrder::query()
            ->selectRaw('customer_id, COUNT(*) as orders_count, SUM(total) as total_amount')
            ->whereNotNull('customer_id')
            ->whereIn('customer_id', $ids)
            ->groupBy('customer_id')
            ->get()
            ->keyBy('customer_id');

        $referredStats = MerOrder::query()
            ->selectRaw('affiliate_referrer_id, COUNT(*) as orders_count, SUM(total) as total_amount')
            ->whereNotNull('affiliate_referrer_id')
            ->whereIn('affiliate_referrer_id', $ids)
            ->groupBy('affiliate_referrer_id')
            ->get()
            ->keyBy('affiliate_referrer_id');

        $orderColumns = [
            'id',
            'order_code',
            'customer_id',
            'customer_name',
            'customer_email',
            'customer_phone',
            'referral_code',
            'affiliate_referrer_id',
            'affiliate_link_id',
            'payment_status',
            'status',
            'sub_total',
            'shipping_fee',
            'discount',
            'total',
            'commission_status',
            'commission_notes',
            'note',
            'created_at',
            'confirmed_at',
            'completed_at',
            'canceled_at',
        ];

        $orderRelations = [
            'items:id,order_id,product_id,product_name,product_sku,qty,price,sub_total',
            'customer:id,first_name,last_name,email,phone_number,referral_code',
            'affiliateReferrer:id,first_name,last_name,email,phone_number,referral_code',
            'affiliateLink:id,name,short_code,referral_code,customer_id',
        ];

        $orderRowCap = min(20000, max(2000, $memberIds->count() * max($ordersLimit, 10)));

        $purchasedBaseQuery = MerOrder::query()->whereIn('customer_id', $ids);
        $purchasedOrdersTotal = (int) (clone $purchasedBaseQuery)->count();
        $purchasedOrders = (clone $purchasedBaseQuery)
            ->with($orderRelations)
            ->latest('created_at')
            ->limit($orderRowCap)
            ->get($orderColumns);
        $purchasedOrdersByCustomer = $purchasedOrders
            ->groupBy(static fn (MerOrder $order): int => (int) ($order->customer_id ?? 0));

        $referredBaseQuery = MerOrder::query()->whereIn('affiliate_referrer_id', $ids);
        $referredOrdersTotal = (int) (clone $referredBaseQuery)->count();
        $referredOrders = (clone $referredBaseQuery)
            ->with($orderRelations)
            ->latest('created_at')
            ->limit($orderRowCap)
            ->get($orderColumns);
        $referredOrdersByReferrer = $referredOrders
            ->groupBy(static fn (MerOrder $order): int => (int) ($order->affiliate_referrer_id ?? 0));

        return [
            'purchased_stats' => $purchasedStats,
            'referred_stats' => $referredStats,
            'purchased_orders_by_customer' => $purchasedOrdersByCustomer,
            'referred_orders_by_referrer' => $referredOrdersByReferrer,
            'purchased_orders_total' => $purchasedOrdersTotal,
            'purchased_orders_loaded' => $purchasedOrders->count(),
            'referred_orders_total' => $referredOrdersTotal,
            'referred_orders_loaded' => $referredOrders->count(),
            'is_truncated' => $purchasedOrdersTotal > $purchasedOrders->count() || $referredOrdersTotal > $referredOrders->count(),
        ];
    }

    protected function transformAffiliateNetworkOrderDetail(MerOrder $order): array
    {
        $order->loadMissing([
            'items:id,order_id,product_id,product_name,product_sku,qty,price,sub_total',
            'customer:id,first_name,last_name,email,phone_number,referral_code',
            'affiliateReferrer:id,first_name,last_name,email,phone_number,referral_code',
            'affiliateLink:id,name,short_code,referral_code,customer_id',
        ]);

        $items = $order->items
            ->map(static fn (MerOrderItem $item): array => [
                'id' => (int) $item->id,
                'product_id' => $item->product_id ? (int) $item->product_id : null,
                'product_name' => (string) ($item->product_name ?: ''),
                'product_sku' => (string) ($item->product_sku ?: ''),
                'quantity' => (int) ($item->qty ?? 0),
                'price' => (float) ($item->price ?? 0),
                'sub_total' => (float) ($item->sub_total ?? 0),
            ])
            ->values()
            ->all();

        return [
            'id' => (int) $order->id,
            'order_code' => (string) ($order->order_code ?: ''),
            'status' => (string) ($order->status ?: ''),
            'payment_status' => (string) ($order->payment_status ?: ''),
            'commission_status' => (string) ($order->commission_status ?: ''),
            'sub_total' => (float) ($order->sub_total ?? 0),
            'shipping_fee' => (float) ($order->shipping_fee ?? 0),
            'discount' => (float) ($order->discount ?? 0),
            'total' => (float) ($order->total ?? 0),
            'customer' => [
                'id' => $order->customer_id ? (int) $order->customer_id : null,
                'name' => (string) ($order->customer_name ?: $order->customer?->full_name ?: ''),
                'email' => (string) ($order->customer_email ?: $order->customer?->email ?: ''),
                'phone' => (string) ($order->customer_phone ?: $order->customer?->phone_number ?: ''),
                'referral_code' => (string) ($order->customer?->referral_code ?: ''),
            ],
            'affiliate' => [
                'referral_code' => (string) ($order->referral_code ?: ''),
                'affiliate_referrer_id' => $order->affiliate_referrer_id ? (int) $order->affiliate_referrer_id : null,
                'affiliate_referrer' => $order->affiliateReferrer ? [
                    'id' => (int) $order->affiliateReferrer->id,
                    'full_name' => (string) ($order->affiliateReferrer->full_name ?: ''),
                    'email' => (string) ($order->affiliateReferrer->email ?: ''),
                    'phone_number' => (string) ($order->affiliateReferrer->phone_number ?: ''),
                    'referral_code' => (string) ($order->affiliateReferrer->referral_code ?: ''),
                ] : null,
                'affiliate_link_id' => $order->affiliate_link_id ? (int) $order->affiliate_link_id : null,
                'affiliate_link' => $order->affiliateLink ? [
                    'id' => (int) $order->affiliateLink->id,
                    'name' => (string) ($order->affiliateLink->name ?: ''),
                    'short_code' => (string) ($order->affiliateLink->short_code ?: ''),
                    'referral_code' => (string) ($order->affiliateLink->referral_code ?: ''),
                ] : null,
            ],
            'items' => $this->nullIfEmptyArray($items),
            'created_at' => $order->created_at?->toIso8601String(),
            'confirmed_at' => $order->confirmed_at?->toIso8601String(),
            'completed_at' => $order->completed_at?->toIso8601String(),
            'canceled_at' => $order->canceled_at?->toIso8601String(),
        ];
    }

    protected function buildAffiliateNetworkTree(
        Collection $nodes,
        int $rootId,
        int $rootDepth,
        int $targetId,
        AffiliateService $affiliateService
    ): ?array {
        if ($nodes->isEmpty()) {
            return null;
        }

        $nodesById = $nodes->keyBy(static fn (MerCustomer $node): int => (int) $node->id);

        if (! $nodesById->has($rootId)) {
            $rootId = (int) ($nodesById->keys()->first() ?: 0);
        }

        if ($rootId <= 0) {
            return null;
        }

        $childrenIndex = [];

        foreach ($nodes as $node) {
            $parentId = $node->parent_id ? (int) $node->parent_id : 0;
            $childrenIndex[$parentId][] = (int) $node->id;
        }

        foreach ($childrenIndex as &$childIds) {
            sort($childIds);
        }
        unset($childIds);

        $buildNode = function (int $nodeId) use (&$buildNode, $nodesById, $childrenIndex, $rootDepth, $targetId, $affiliateService): ?array {
            $node = $nodesById->get($nodeId);

            if (! $node instanceof MerCustomer) {
                return null;
            }

            $memberDepth = count($affiliateService->parsePathSegments((string) $node->path));
            $children = collect($childrenIndex[$nodeId] ?? [])
                ->map(static fn (int $childId): ?array => $buildNode($childId))
                ->filter()
                ->values()
                ->all();

            return [
                'id' => (int) $node->id,
                'parent_id' => $node->parent_id ? (int) $node->parent_id : null,
                'full_name' => (string) ($node->full_name ?: ''),
                'email' => (string) ($node->email ?: ''),
                'phone_number' => (string) ($node->phone_number ?: ''),
                'referral_code' => (string) ($node->referral_code ?: ''),
                'role' => (string) ($node->role ?: ''),
                'affiliate_status' => (string) ($node->affiliate_status ?: ''),
                'level_from_root' => max(0, $memberDepth - $rootDepth),
                'is_target_customer' => (int) $node->id === $targetId,
                'children' => $this->nullIfEmptyArray($children),
            ];
        };

        return $buildNode($rootId);
    }

    protected function buildCustomerPathDistanceSqlExpression(): string
    {
        return '((LENGTH(COALESCE(path, "")) - LENGTH(REPLACE(COALESCE(path, ""), "|", ""))) / 2) - ((LENGTH(?) - LENGTH(REPLACE(?, "|", ""))) / 2)';
    }

    protected function buildVietnameseInsensitiveSqlExpression(string $expression): string
    {
        $sqlExpression = "LOWER(COALESCE($expression, ''))";
        $groups = [
            'a' => 'àáạảãâầấậẩẫăằắặẳẵ',
            'e' => 'èéẹẻẽêềếệểễ',
            'i' => 'ìíịỉĩ',
            'o' => 'òóọỏõôồốộổỗơờớợởỡ',
            'u' => 'ùúụủũưừứựửữ',
            'y' => 'ỳýỵỷỹ',
            'd' => 'đ',
        ];

        foreach ($groups as $replaceTo => $characters) {
            $letters = preg_split('//u', $characters, -1, PREG_SPLIT_NO_EMPTY) ?: [];

            foreach ($letters as $replaceFrom) {
                $escapedReplaceFrom = str_replace("'", "''", $replaceFrom);
                $sqlExpression = "REPLACE($sqlExpression, '$escapedReplaceFrom', '$replaceTo')";
            }
        }

        return $sqlExpression;
    }

    protected function normalizeVietnameseKeyword(string $value): string
    {
        $normalized = Str::lower(Str::ascii($value));
        $normalized = preg_replace('/\s+/', ' ', $normalized) ?: $normalized;

        return trim($normalized);
    }

    protected function normalizeReferralKeyword(string $value): string
    {
        return strtoupper(trim($value));
    }

    protected function affiliateReportCustomerSelectColumns(): array
    {
        return [
            'id',
            'parent_id',
            'first_name',
            'last_name',
            'email',
            'phone_number',
            'referral_code',
            'affiliate_status',
            'role',
            'path',
            'created_at',
            'updated_at',
        ];
    }

    protected function nullIfEmptyArray(array $items): ?array
    {
        return $items === [] ? null : $items;
    }

    protected function parseNullableBooleanInput(mixed $value): ?bool
    {
        if ($value === null) {
            return null;
        }

        if (is_bool($value)) {
            return $value;
        }

        if (is_int($value)) {
            if ($value === 1) {
                return true;
            }

            if ($value === 0) {
                return false;
            }

            return null;
        }

        if (is_string($value)) {
            $normalized = strtolower(trim($value));

            if (in_array($normalized, ['1', 'true', 'yes', 'on'], true)) {
                return true;
            }

            if (in_array($normalized, ['0', 'false', 'no', 'off'], true)) {
                return false;
            }
        }

        return null;
    }

    protected function resolveSortDirection(Request $request, string $default = 'desc'): string
    {
        $raw = trim((string) $request->input('sort_direction', $request->input('sort_order', $default)));
        $normalized = strtolower($raw);

        return in_array($normalized, ['asc', 'desc'], true) ? $normalized : $default;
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
}
