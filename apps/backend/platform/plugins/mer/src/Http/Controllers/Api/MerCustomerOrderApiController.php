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
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\MerCheckoutDiscountService;
use Illuminate\Support\Facades\DB;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Orders
 */
class MerCustomerOrderApiController extends BaseApiController
{
    /**
     * Create my order
     *
     * @authenticated
     * @bodyParam shipping_address string required Full shipping address. Example: Số 1, Đường ABC, Quận Ba Đình, Hà Nội
     * @bodyParam shipping_method string Shipping method (delivery or store_pickup). Example: delivery
     * @bodyParam shipping_fee number optional Shipping fee override. Can be negative when shipping is subsidized. Example: -20000
     * @bodyParam payment_method string required Payment method name. Example: Chuyển khoản Vietcombank
     * @bodyParam referral_code string optional Active referral code. Example: ABC123XYZ
     * @bodyParam affiliate_link_id integer optional Affiliate link id. Example: 69
     * @bodyParam items object[] required Order items array.
     * @bodyParam items[].product_id integer Product ID from mer_products. Example: 80
     * @bodyParam items[].product_name string required Product name. Example: Viên uống Collagen Plus 60 viên
     * @bodyParam items[].product_sku string optional Product SKU. Example: SKU-001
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
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $validated = $request->validate([
            'shipping_address' => 'required|string',
            'shipping_method' => 'nullable|string|in:delivery,store_pickup',
            'shipping_fee' => 'nullable|numeric',
            'payment_method' => 'required|string',
            'coupon_code' => 'nullable|string|max:32',
            'referral_code' => 'nullable|string|max:32',
            'affiliate_link_id' => 'nullable|exists:mer_affiliate_links,id',
            'items' => 'required|array|min:1',
            'items.*.product_id' => 'required|integer|exists:mer_products,id',
            'items.*.product_name' => 'required|string',
            'items.*.product_sku' => 'nullable|string|max:255',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.price' => 'nullable|numeric|min:0',
            'note' => 'nullable|string',
        ]);

        try {
            $order = DB::transaction(function () use ($validated, $customer, $affiliateService, $discountService): MerOrder {
                $shippingMethod = $validated['shipping_method'] ?? 'delivery';
                $shippingFee = $this->resolveShippingFee($validated, $shippingMethod);
                $subTotal = 0;
                $orderItems = [];

                foreach ($validated['items'] as $item) {
                    $productId = (int) $item['product_id'];
                    $product = \Botble\Mer\Models\MerProduct::query()
                        ->whereKey($productId)
                        ->lockForUpdate()
                        ->first();

                    if (! $product || $product->status !== 'published') {
                        throw ValidationException::withMessages([
                            'items' => ['Một số sản phẩm không khả dụng để đặt hàng.'],
                        ]);
                    }

                    $qty = (int) $item['qty'];

                    if ($qty > (int) $product->quantity) {
                        throw ValidationException::withMessages([
                            'items' => ['Số lượng đặt vượt quá tồn kho hiện tại.'],
                        ]);
                    }

                    $unitPrice = (float) ($product->sale_price ?? $product->price ?? 0);
                    $lineTotal = round($unitPrice * $qty, 2);
                    $subTotal += $lineTotal;

                    $orderItems[] = [
                        'product_id' => $productId,
                        'product_name' => $product->name ?: $item['product_name'],
                        'product_sku' => $product->sku ?: ($item['product_sku'] ?? null),
                        'qty' => $qty,
                        'price' => $unitPrice,
                        'sub_total' => $lineTotal,
                    ];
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
                    'customer_id' => $customer->getKey(),
                    'customer_name' => $customer->full_name ?: $customer->email,
                    'customer_phone' => $customer->phone_number ?: 'N/A',
                    'customer_email' => $customer->email,
                    'shipping_address' => $validated['shipping_address'],
                    'shipping_method' => $shippingMethod,
                    'payment_method' => $validated['payment_method'],
                    'coupon_code' => $couponCode,
                    'referral_code' => $referralCode,
                    'affiliate_referrer_id' => $referrer?->getKey() ?: $customer->parent_id,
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

                    \Botble\Mer\Models\MerProduct::query()
                        ->whereKey((int) $item['product_id'])
                        ->decrement('quantity', (int) $item['qty']);
                }

                $affiliateService->ensureOrderReferralHierarchy($order);
                $order = $affiliateService->syncOrderAffiliateMapping($order);

                MerOrderLog::log((int) $order->id, 'customer_order_created', 'success', 'Customer created order successfully');

                return $order->load(['items', 'customer', 'affiliateReferrer', 'affiliateLink']);
            });
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu đặt hàng không hợp lệ.');
        }

        return $this->apiSuccessResponse(
            new MerOrderResource($order),
            'Order created successfully',
            201
        );
    }

    /**
     * Get my orders
     *
     * @authenticated
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam status string Filter by status (pending, confirmed, processing, shipping, completed, canceled). No-example
     */
    public function index(Request $request): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $query = MerOrder::query()
            ->with(['items', 'customer', 'affiliateReferrer', 'affiliateLink'])
            ->where('customer_id', $customer->getKey())
            ->orderByDesc('created_at');

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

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
     * Get order detail
     *
     * @authenticated
     * @urlParam order_code string required Order code from database. Example: MER-ODR-00001
     */
    public function show(Request $request, string $orderCode): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $order = MerOrder::query()
            ->with(['items', 'customer', 'affiliateReferrer', 'affiliateLink'])
            ->where('order_code', $orderCode)
            ->where('customer_id', $customer->getKey())
            ->first();

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        return $this->apiSuccessResponse(
            new MerOrderDetailResource($order),
            'Order retrieved successfully'
        );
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

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }
}
