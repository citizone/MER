<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerOrderDetailResource;
use Botble\Mer\Http\Resources\MerOrderResource;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\MerCheckoutDiscountService;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Orders
 */
class MerOrderApiController extends BaseApiController
{
    /**
     * Get orders list
     *
     * @authenticated
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam status string Filter by status (pending, confirmed, processing, shipping, completed, canceled). No-example
     * @queryParam payment_status string Filter by payment status (unpaid, paid, refunded). No-example
     * @queryParam shipping_method string Filter by shipping method (delivery, store_pickup). No-example
     * @queryParam search string Search by order code, customer name, phone. No-example
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerOrder::query()
            ->with(['items', 'customer', 'affiliateReferrer', 'affiliateLink']);

        if (! $this->hasAdminPrivileges($request)) {
            $customer = $this->resolveAuthenticatedCustomer($request);

            if (! $customer) {
                return $this->apiErrorResponse('Unauthenticated.', 401);
            }

            $this->applyCustomerOrderScope($query, $customer);
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($paymentStatus = trim((string) $request->input('payment_status', ''))) {
            $query->where('payment_status', $paymentStatus);
        }

        if ($shippingMethod = trim((string) $request->input('shipping_method', ''))) {
            $query->where('shipping_method', $shippingMethod);
        }

        if ($commissionStatus = trim((string) $request->input('commission_status', ''))) {
            $query->where('commission_status', $commissionStatus);
        }

        if ($createdFrom = trim((string) $request->input('created_from', ''))) {
            try {
                $query->where('created_at', '>=', Carbon::parse($createdFrom)->startOfDay());
            } catch (\Throwable) {
                // Ignore invalid filter value.
            }
        }

        if ($createdTo = trim((string) $request->input('created_to', ''))) {
            try {
                $query->where('created_at', '<=', Carbon::parse($createdTo)->endOfDay());
            } catch (\Throwable) {
                // Ignore invalid filter value.
            }
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('order_code', 'like', "%{$search}%")
                    ->orWhere('customer_name', 'like', "%{$search}%")
                    ->orWhere('customer_phone', 'like', "%{$search}%");
            });
        }

        $allowedSorts = [
            'id',
            'order_code',
            'customer_name',
            'total',
            'status',
            'payment_status',
            'created_at',
            'updated_at',
        ];

        $sortBy = (string) $request->input('sort_by', 'created_at');

        if (! in_array($sortBy, $allowedSorts, true)) {
            $sortBy = 'created_at';
        }

        $sortOrder = strtolower((string) $request->input('sort_order', $request->input('sort_direction', 'desc')));
        $sortOrder = $sortOrder === 'asc' ? 'asc' : 'desc';

        $query
            ->orderBy($sortBy, $sortOrder)
            ->orderByDesc('id');

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            MerOrderResource::collection($paginator->getCollection())->resolve(),
            'Orders retrieved successfully'
        );
    }

    /**
     * Get orders summary stats
     *
     * @authenticated
     */
    public function stats(Request $request): JsonResponse
    {
        if (! $this->hasAdminPrivileges($request)) {
            return $this->apiErrorResponse('Forbidden', 403);
        }

        $summary = MerOrder::query()
            ->selectRaw('COUNT(*) as aggregate_total')
            ->selectRaw("SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as aggregate_pending")
            ->selectRaw("SUM(CASE WHEN status IN ('confirmed', 'processing', 'shipping') THEN 1 ELSE 0 END) as aggregate_processing")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as aggregate_completed")
            ->selectRaw("SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) as aggregate_canceled")
            ->selectRaw("SUM(CASE WHEN payment_status = 'paid' THEN 1 ELSE 0 END) as aggregate_paid")
            ->selectRaw("SUM(CASE WHEN payment_status = 'unpaid' THEN 1 ELSE 0 END) as aggregate_unpaid")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END) as aggregate_revenue_completed")
            ->selectRaw("SUM(CASE WHEN payment_status = 'paid' THEN total ELSE 0 END) as aggregate_revenue_paid")
            ->first();

        return $this->apiSuccessResponse([
            'total' => (int) ($summary?->aggregate_total ?? 0),
            'pending' => (int) ($summary?->aggregate_pending ?? 0),
            'processing' => (int) ($summary?->aggregate_processing ?? 0),
            'completed' => (int) ($summary?->aggregate_completed ?? 0),
            'canceled' => (int) ($summary?->aggregate_canceled ?? 0),
            'paid' => (int) ($summary?->aggregate_paid ?? 0),
            'unpaid' => (int) ($summary?->aggregate_unpaid ?? 0),
            'revenue_completed' => (float) ($summary?->aggregate_revenue_completed ?? 0),
            'revenue_paid' => (float) ($summary?->aggregate_revenue_paid ?? 0),
        ], 'Order stats retrieved successfully');
    }

    /**
     * Get order detail
     *
     * @authenticated
     * @urlParam id integer required Order ID from database. Example: 34
     */
    public function show(Request $request, string $id): JsonResponse
    {
        $order = $this->resolveOrderByIdentifier($id, ['items', 'customer', 'affiliateReferrer', 'affiliateLink', 'logs']);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        if (! $this->hasAdminPrivileges($request)) {
            $customer = $this->resolveAuthenticatedCustomer($request);

            if (! $customer) {
                return $this->apiErrorResponse('Unauthenticated.', 401);
            }

            if (! $this->canCustomerAccessOrder($order, $customer)) {
                return $this->apiNotFoundResponse('Order not found');
            }
        }

        return $this->apiSuccessResponse(
            new MerOrderDetailResource($order),
            'Order retrieved successfully'
        );
    }

    /**
     * Create order
     *
     * @authenticated
     * @bodyParam customer_id integer Customer ID from database. Example: 33
     * @bodyParam customer_name string required Customer full name. Example: John Doe
     * @bodyParam customer_phone string required Customer phone number. Example: 0945673399
     * @bodyParam customer_email string Customer email address. Example: duy@gmail.com
     * @bodyParam shipping_address string required Full shipping address. Example: Số 1, Đường ABC, Quận Ba Đình, Hà Nội
     * @bodyParam shipping_method string Shipping method (delivery or store_pickup). Example: delivery
     * @bodyParam shipping_fee number optional Shipping fee override. Can be negative when shipping is subsidized. Example: -20000
     * @bodyParam payment_method string required Payment method name. Example: Chuyển khoản Vietcombank
     * @bodyParam items object[] required Order items array.
     * @bodyParam items[].product_id integer Product ID from mer_products. Example: 80
     * @bodyParam items[].product_name string required Product name. Example: Viên uống Collagen Plus 60 viên
     * @bodyParam items[].qty integer required Quantity. Example: 2
     * @bodyParam items[].price number required Unit price. Example: 450000
     * @bodyParam note string Optional order note. Example: Giao hàng giờ hành chính
     */
    public function store(
        Request $request,
        AffiliateService $affiliateService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        $hasAdminPrivileges = $this->hasAdminPrivileges($request);
        $authenticatedCustomer = null;

        if (! $hasAdminPrivileges) {
            $authenticatedCustomer = $this->resolveAuthenticatedCustomer($request);

            if (! $authenticatedCustomer) {
                return $this->apiErrorResponse('Unauthenticated.', 401);
            }
        }

        $validated = $request->validate([
            'customer_id' => 'nullable|exists:mer_customers,id',
            'customer_name' => 'required|string|max:255',
            'customer_phone' => 'required|string|max:20',
            'customer_email' => 'nullable|email',
            'shipping_address' => 'required|string',
            'shipping_method' => 'nullable|string|in:delivery,store_pickup',
            'shipping_fee' => 'nullable|numeric',
            'payment_method' => 'required|string',
            'coupon_code' => 'nullable|string|max:32',
            'referral_code' => 'nullable|string|max:32',
            'affiliate_link_id' => 'nullable|exists:mer_affiliate_links,id',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'nullable|exists:mer_products,id',
            'items.*.product_name' => 'required|string',
            'items.*.product_sku' => 'nullable|string|max:255',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.price' => 'nullable|numeric|min:0',
            'note' => 'nullable|string',
        ]);

        if (! $hasAdminPrivileges && $authenticatedCustomer instanceof MerCustomer) {
            $validated['customer_id'] = (int) $authenticatedCustomer->getKey();
            $validated['customer_email'] = $authenticatedCustomer->email ?: ($validated['customer_email'] ?? null);
            $validated['customer_name'] = $authenticatedCustomer->full_name !== ''
                ? $authenticatedCustomer->full_name
                : ($validated['customer_name'] ?? $authenticatedCustomer->email);
            $validated['customer_phone'] = ! empty($authenticatedCustomer->phone_number)
                ? $authenticatedCustomer->phone_number
                : ($validated['customer_phone'] ?? 'N/A');
        }

        if (! $hasAdminPrivileges && collect($validated['items'])->contains(fn ($item) => empty($item['product_id']))) {
            return $this->apiValidationErrorResponse([
                'items' => ['Khách hàng bắt buộc truyền product_id cho từng sản phẩm.'],
            ], 'Validation failed');
        }

        try {
            $order = DB::transaction(function () use (
                $validated,
                $affiliateService,
                $discountService,
                $hasAdminPrivileges
            ): MerOrder {
                $shippingMethod = $validated['shipping_method'] ?? 'delivery';
                $shippingFee = $this->resolveShippingFee($validated, $shippingMethod);
                $subTotal = 0;
                $orderItems = [];

                foreach ($validated['items'] as $item) {
                    $qty = (int) $item['qty'];
                    $productId = ! empty($item['product_id']) ? (int) $item['product_id'] : null;

                    if ($productId) {
                        $product = \Botble\Mer\Models\MerProduct::query()
                            ->whereKey($productId)
                            ->lockForUpdate()
                            ->first();

                        if (! $product || $product->status !== 'published') {
                            throw ValidationException::withMessages([
                                'items' => ['Một số sản phẩm không khả dụng để đặt hàng.'],
                            ]);
                        }

                        if ($qty > (int) $product->quantity) {
                            throw ValidationException::withMessages([
                                'items' => ['Số lượng đặt vượt quá tồn kho hiện tại.'],
                            ]);
                        }

                        $resolvedPrice = $hasAdminPrivileges
                            ? (float) ($item['price'] ?? ($product->sale_price ?? $product->price ?? 0))
                            : (float) ($product->sale_price ?? $product->price ?? 0);

                        $orderItems[] = [
                            'product_id' => $productId,
                            'product_name' => $product->name ?: $item['product_name'],
                            'product_sku' => $product->sku ?: ($item['product_sku'] ?? null),
                            'qty' => $qty,
                            'price' => $resolvedPrice,
                            'sub_total' => round($resolvedPrice * $qty, 2),
                        ];
                    } else {
                        $resolvedPrice = (float) ($item['price'] ?? 0);
                        $orderItems[] = [
                            'product_id' => null,
                            'product_name' => $item['product_name'],
                            'product_sku' => $item['product_sku'] ?? null,
                            'qty' => $qty,
                            'price' => $resolvedPrice,
                            'sub_total' => round($resolvedPrice * $qty, 2),
                        ];
                    }

                    $subTotal += (float) $orderItems[array_key_last($orderItems)]['sub_total'];
                }

                $couponCode = $discountService->normalizeCouponCode((string) ($validated['coupon_code'] ?? ''));
                $coupon = $couponCode
                    ? $discountService->consumeCoupon($couponCode, $subTotal)
                    : $discountService->previewCoupon(null, $subTotal);

                if ($couponCode && ! ($coupon['is_valid'] ?? false)) {
                    throw ValidationException::withMessages([
                        'coupon_code' => [$coupon['message'] ?? 'Mã giảm giá không hợp lệ.'],
                    ]);
                }

                $discount = (float) ($coupon['discount_amount'] ?? 0);
                $total = max(0, $subTotal + $shippingFee - $discount);
                $referralCode = ! empty($validated['referral_code'])
                    ? strtoupper(trim((string) $validated['referral_code']))
                    : null;

                $referrer = $affiliateService->resolveReferrer($referralCode);
                $affiliateLink = null;

                if (! empty($validated['affiliate_link_id'])) {
                    $affiliateLink = MerAffiliateLink::query()->find($validated['affiliate_link_id']);
                } elseif ($referrer) {
                    $affiliateLink = MerAffiliateLink::query()
                        ->where('customer_id', $referrer->getKey())
                        ->where(function ($query) use ($referralCode): void {
                            $query
                                ->where('short_code', $referralCode)
                                ->orWhere('referral_code', $referralCode);
                        })
                        ->first();
                }

                $order = MerOrder::query()->create([
                    'customer_id' => $validated['customer_id'] ?? null,
                    'customer_name' => $validated['customer_name'],
                    'customer_phone' => $validated['customer_phone'],
                    'customer_email' => $validated['customer_email'] ?? null,
                    'shipping_address' => $validated['shipping_address'],
                    'shipping_method' => $shippingMethod,
                    'payment_method' => $validated['payment_method'],
                    'coupon_code' => $couponCode,
                    'referral_code' => $referralCode,
                    'affiliate_referrer_id' => $referrer?->getKey(),
                    'affiliate_link_id' => $affiliateLink?->getKey(),
                    'sub_total' => round($subTotal, 2),
                    'shipping_fee' => $shippingFee,
                    'discount' => round($discount, 2),
                    'total' => round($total, 2),
                    'commission_status' => 'pending',
                    'note' => $validated['note'] ?? null,
                    'metadata' => ($coupon['is_valid'] ?? false) ? [
                        'discount' => [
                            'discount_id' => (int) ($coupon['discount_id'] ?? 0),
                            'coupon_code' => $coupon['code'] ?? $couponCode,
                            'title' => $coupon['title'] ?? null,
                            'type' => $coupon['type'] ?? null,
                            'type_option' => $coupon['type_option'] ?? null,
                            'value' => (float) ($coupon['value'] ?? 0),
                            'amount' => (float) ($coupon['discount_amount'] ?? 0),
                        ],
                    ] : null,
                ]);

                foreach ($orderItems as $item) {
                    MerOrderItem::query()->create([
                        'order_id' => $order->id,
                        'product_id' => $item['product_id'],
                        'product_name' => $item['product_name'],
                        'product_sku' => $item['product_sku'],
                        'qty' => $item['qty'],
                        'price' => $item['price'],
                        'sub_total' => $item['sub_total'],
                    ]);

                    if (! empty($item['product_id'])) {
                        \Botble\Mer\Models\MerProduct::query()
                            ->whereKey((int) $item['product_id'])
                            ->decrement('quantity', (int) $item['qty']);
                    }
                }

                $affiliateService->ensureOrderReferralHierarchy($order);
                $order = $affiliateService->syncOrderAffiliateMapping($order);

                MerOrderLog::log((int) $order->id, 'order_created', 'success', 'Order created successfully');

                return $order->load(['items', 'customer', 'affiliateReferrer', 'affiliateLink']);
            });
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Validation failed');
        }

        return $this->apiSuccessResponse(
            new MerOrderResource($order),
            'Order created successfully',
            201
        );
    }

    /**
     * Update order status
     *
     * @authenticated
     * @urlParam id integer required Order ID from database. Example: 34
     * @bodyParam status string required Order status (pending, confirmed, processing, shipping, completed, canceled). Example: confirmed
     * @bodyParam payment_status string Payment status (unpaid, paid, refunded). Example: paid
     */
    public function updateStatus(string $id, Request $request, AffiliateService $affiliateService): JsonResponse
    {
        if (! $this->hasAdminPrivileges($request)) {
            return $this->apiErrorResponse('Forbidden', 403);
        }

        $order = $this->resolveOrderByIdentifier($id);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        $validated = $request->validate([
            'status' => 'required|in:pending,confirmed,processing,shipping,completed,canceled',
            'payment_status' => 'nullable|in:unpaid,paid,refunded',
        ]);

        $oldStatus = $order->status;
        $order->update($validated);

        if ($validated['status'] === 'confirmed' && ! $order->confirmed_at) {
            $order->update(['confirmed_at' => now()]);
        }

        if ($validated['status'] === 'completed' && ! $order->completed_at) {
            $order->update(['completed_at' => now()]);
        }

        if ($validated['status'] === 'canceled' && ! $order->canceled_at) {
            $order->update(['canceled_at' => now()]);
        }

        MerOrderLog::log(
            (int) $order->id,
            'status_updated',
            'success',
            "Status changed from {$oldStatus} to {$validated['status']}"
        );

        $freshOrder = $affiliateService->syncOrderAffiliateMapping($order->fresh());

        if ($affiliateService->shouldProcessOrderCommission($freshOrder)) {
            $affiliateService->syncCommissionsForOrder($freshOrder);
        }

        if ($freshOrder->status === 'canceled' || ($validated['payment_status'] ?? null) === 'refunded') {
            $affiliateService->cancelCommissionsForOrder($freshOrder, 'Order canceled or refunded by admin.');
        }

        return $this->apiSuccessResponse(
            new MerOrderResource($order->fresh()->load(['items', 'customer', 'affiliateReferrer', 'affiliateLink'])),
            'Order status updated successfully'
        );
    }

    /**
     * Delete order
     *
     * @authenticated
     * @urlParam id integer required Order ID. Example: 34
     */
    public function destroy(string $id, Request $request): JsonResponse
    {
        if (! $this->hasAdminPrivileges($request)) {
            return $this->apiErrorResponse('Forbidden', 403);
        }

        $order = $this->resolveOrderByIdentifier($id);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        $orderCode = $order->order_code;
        $order->delete();

        MerOrderLog::log(null, 'order_deleted', 'warning', "Order {$orderCode} deleted");

        return $this->apiSuccessResponse(null, 'Order deleted successfully');
    }

    protected function resolveShippingFee(array $validated, string $shippingMethod): float
    {
        if ($shippingMethod === 'store_pickup') {
            return 0.0;
        }

        if (array_key_exists('shipping_fee', $validated) && $validated['shipping_fee'] !== null) {
            return round((float) $validated['shipping_fee'], 2);
        }

        return 20000.0;
    }

    protected function resolveOrderByIdentifier(string $identifier, array $with = []): ?MerOrder
    {
        $identifier = trim($identifier);

        if ($identifier === '') {
            return null;
        }

        $query = MerOrder::query();

        if ($with) {
            $query->with($with);
        }

        if (ctype_digit($identifier)) {
            $orderById = (clone $query)->find((int) $identifier);

            if ($orderById) {
                return $orderById;
            }
        }

        return $query->where('order_code', $identifier)->first();
    }

    protected function hasAdminPrivileges(Request $request): bool
    {
        $authenticatedUser = $request->user();

        return $this->isActiveAdminCustomer($authenticatedUser);
    }

    protected function isActiveAdminCustomer(mixed $user): bool
    {
        if (! $user instanceof MerCustomer) {
            return false;
        }

        $status = strtolower(trim((string) $user->status));
        $role = strtolower(trim((string) $user->role));

        $isActive = in_array($status, ['active', 'activated'], true);
        $isAdminRole = str_contains($role, 'admin') || str_contains($role, 'super');

        return $isActive && $isAdminRole;
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function applyCustomerOrderScope(Builder $query, MerCustomer $customer): void
    {
        $customerId = (int) $customer->getKey();

        $query->where(function (Builder $builder) use ($customerId): void {
            $builder
                ->where('customer_id', $customerId)
                ->orWhere('affiliate_referrer_id', $customerId);
        });
    }

    protected function canCustomerAccessOrder(MerOrder $order, MerCustomer $customer): bool
    {
        $customerId = (int) $customer->getKey();

        return (int) ($order->customer_id ?? 0) === $customerId
            || (int) ($order->affiliate_referrer_id ?? 0) === $customerId;
    }
}
