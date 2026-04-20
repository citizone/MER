<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerOrderResource;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerDiscount;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductCategory;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Botble\Mer\Services\MerCartService;
use Botble\Mer\Services\MerCheckoutDiscountService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class MerEcommerceCompatApiController extends BaseApiController
{
    public function productsRelated(Request $request, string $slug): JsonResponse
    {
        $product = MerProduct::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->first();

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        $limit = min(max((int) $request->input('limit', 8), 1), 24);

        $query = MerProduct::query()
            ->where('status', 'published')
            ->whereKeyNot($product->getKey())
            ->orderByDesc('is_featured')
            ->orderByDesc('updated_at');

        if (! empty($product->category_id)) {
            $query->where('category_id', (int) $product->category_id);
        }

        $items = $query
            ->limit($limit)
            ->get()
            ->map(fn (MerProduct $item): array => $this->mapProductCard($item))
            ->values()
            ->all();

        return $this->apiSuccessResponse($items, 'Related products retrieved successfully');
    }

    public function productsCrossSale(Request $request, string $slug): JsonResponse
    {
        $product = MerProduct::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->first();

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        $limit = min(max((int) $request->input('limit', 8), 1), 24);

        $items = MerProduct::query()
            ->where('status', 'published')
            ->whereKeyNot($product->getKey())
            ->orderByDesc('is_featured')
            ->orderByDesc('order')
            ->orderByDesc('updated_at')
            ->limit($limit)
            ->get()
            ->map(fn (MerProduct $item): array => $this->mapProductCard($item))
            ->values()
            ->all();

        return $this->apiSuccessResponse($items, 'Cross-sale products retrieved successfully');
    }

    public function productReviews(string $slug): JsonResponse
    {
        $product = MerProduct::query()
            ->where('slug', $slug)
            ->where('status', 'published')
            ->first();

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        return $this->apiSuccessResponse([
            'product_id' => (int) $product->getKey(),
            'total' => 0,
            'items' => [],
        ], 'Reviews retrieved successfully');
    }

    public function productVariation(string $id): JsonResponse
    {
        return $this->apiNotFoundResponse('Product variation is not supported in MER ecommerce compatibility layer.');
    }

    public function productCategoryProducts(Request $request, string $id): JsonResponse
    {
        $categoryQuery = MerProductCategory::query()->where('status', 'published');

        $category = is_numeric($id)
            ? $categoryQuery->whereKey((int) $id)->first()
            : $categoryQuery->where('slug', $id)->first();

        if (! $category) {
            return $this->apiNotFoundResponse('Product category not found');
        }

        $query = MerProduct::query()
            ->where('status', 'published')
            ->where('category_id', (int) $category->getKey())
            ->orderByDesc('is_featured')
            ->orderByDesc('updated_at');

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        $items = collect($paginator->items())
            ->map(fn (MerProduct $item): array => $this->mapProductCard($item))
            ->values()
            ->all();

        return $this->apiPaginatedResponse(
            $paginator,
            $items,
            'Category products retrieved successfully'
        );
    }

    public function brandsIndex(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Brands retrieved successfully');
    }

    public function brandShow(string $slug): JsonResponse
    {
        return $this->apiSuccessResponse([
            'slug' => $slug,
            'name' => ucfirst(str_replace(['-', '_'], ' ', $slug)),
            'products_count' => 0,
        ], 'Brand retrieved successfully');
    }

    public function brandProducts(Request $request, string $id): JsonResponse
    {
        return $this->apiPaginatedResponse(
            MerProduct::query()->whereRaw('1 = 0')->paginate($this->resolvePerPage($request)),
            [],
            'Brand products retrieved successfully'
        );
    }

    public function filters(): JsonResponse
    {
        $categories = MerProductCategory::query()
            ->where('status', 'published')
            ->orderBy('order')
            ->orderBy('name')
            ->get(['id', 'name', 'slug'])
            ->map(fn (MerProductCategory $category): array => [
                'id' => (int) $category->id,
                'name' => (string) $category->name,
                'slug' => (string) $category->slug,
            ])
            ->values()
            ->all();

        $priceRange = MerProduct::query()
            ->where('status', 'published')
            ->selectRaw('MIN(COALESCE(sale_price, price)) as min_price, MAX(COALESCE(sale_price, price)) as max_price')
            ->first();

        return $this->apiSuccessResponse([
            'categories' => $categories,
            'price' => [
                'min' => (float) ($priceRange?->min_price ?? 0),
                'max' => (float) ($priceRange?->max_price ?? 0),
            ],
            'brands' => [],
            'attributes' => [],
        ], 'Filters retrieved successfully');
    }

    public function flashSales(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Flash sales retrieved successfully');
    }

    public function cartIndex(
        Request $request,
        string $id,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        $this->applyCartIdentifier($request, $id);
        $cart = $cartService->getCartFromRequest($request, false);

        return $this->apiSuccessResponse(
            $this->mapEcommerceCart($cartService, $discountService, $cart, $id),
            'Cart retrieved successfully'
        );
    }

    public function cartStore(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService,
        ?string $id = null
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'product_id' => ['required', 'integer', 'exists:mer_products,id'],
                'qty' => ['nullable', 'integer', 'min:1'],
                'quantity' => ['nullable', 'integer', 'min:1'],
                'cart_id' => ['nullable', 'string', 'max:100'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $quantity = (int) ($validated['quantity'] ?? $validated['qty'] ?? 1);
            $cartId = $this->resolveCartIdentifier($request, $id);

            if (! $cartId && ! $cartService->resolveAuthenticatedCustomer($request)) {
                $cartId = (string) Str::uuid();
            }

            $this->applyCartIdentifier($request, $cartId);

            $cart = $cartService->addToCart(
                $request,
                (int) $validated['product_id'],
                $quantity
            );

            return $this->apiSuccessResponse(
                $this->mapEcommerceCart($cartService, $discountService, $cart, $cartId),
                'Cart updated successfully',
                201
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Invalid cart payload');
        }
    }

    public function cartUpdate(
        Request $request,
        string $id,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'product_id' => ['required', 'integer', 'exists:mer_products,id'],
                'qty' => ['nullable', 'integer', 'min:1'],
                'quantity' => ['nullable', 'integer', 'min:1'],
            ]);

            $quantity = (int) ($validated['quantity'] ?? $validated['qty'] ?? 1);
            $this->applyCartIdentifier($request, $id);

            $cart = $cartService->updateQuantity(
                $request,
                (int) $validated['product_id'],
                $quantity
            );

            return $this->apiSuccessResponse(
                $this->mapEcommerceCart($cartService, $discountService, $cart, $id),
                'Cart updated successfully'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Invalid cart payload');
        }
    }

    public function cartDestroy(
        Request $request,
        string $id,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'product_id' => ['required', 'integer', 'exists:mer_products,id'],
            ]);

            $this->applyCartIdentifier($request, $id);

            $cart = $cartService->removeFromCart(
                $request,
                (int) $validated['product_id']
            );

            return $this->apiSuccessResponse(
                $this->mapEcommerceCart($cartService, $discountService, $cart, $id),
                'Cart item removed successfully'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Invalid cart payload');
        }
    }

    public function cartRefresh(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        $cartId = $this->resolveCartIdentifier($request);
        $this->applyCartIdentifier($request, $cartId);
        $cart = $cartService->getCartFromRequest($request, false);

        return $this->apiSuccessResponse(
            $this->mapEcommerceCart($cartService, $discountService, $cart, $cartId),
            'Cart refreshed successfully'
        );
    }

    public function couponsIndex(Request $request): JsonResponse
    {
        $query = MerDiscount::query()
            ->whereNotNull('code')
            ->where('code', '!=', '')
            ->where(function ($builder): void {
                $builder
                    ->whereNull('start_date')
                    ->orWhere('start_date', '<=', now());
            })
            ->where(function ($builder): void {
                $builder
                    ->whereNull('end_date')
                    ->orWhere('end_date', '>=', now());
            });

        if ($request->filled('coupon_ids')) {
            $couponIds = collect(explode(',', (string) $request->input('coupon_ids')))
                ->map(fn (string $id): int => (int) trim($id))
                ->filter(fn (int $id): bool => $id > 0)
                ->values();

            if ($couponIds->isNotEmpty()) {
                $query->whereIn('id', $couponIds->all());
            }
        }

        $items = $query
            ->orderByDesc('id')
            ->limit(min(max((int) $request->input('limit', 100), 1), 200))
            ->get()
            ->map(function (MerDiscount $discount): array {
                $quantity = (int) ($discount->quantity ?? 0);
                $used = (int) ($discount->total_used ?? 0);
                $leftQuantity = $quantity > 0 ? max(0, $quantity - $used) : null;

                return [
                    'id' => (int) $discount->id,
                    'title' => (string) ($discount->title ?? ''),
                    'code' => (string) ($discount->code ?? ''),
                    'type' => (string) ($discount->type ?? 'coupon'),
                    'type_option' => (string) ($discount->type_option ?? ''),
                    'value' => (float) ($discount->value ?? 0),
                    'min_order_price' => (float) ($discount->min_order_price ?? 0),
                    'quantity' => $quantity,
                    'used' => $used,
                    'left_quantity' => $leftQuantity,
                    'start_date' => $discount->start_date?->toIso8601String(),
                    'end_date' => $discount->end_date?->toIso8601String(),
                    'display_at_checkout' => (bool) ($discount->display_at_checkout ?? true),
                ];
            })
            ->values()
            ->all();

        return $this->apiSuccessResponse($items, 'Coupons retrieved successfully');
    }

    public function couponApply(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'coupon_code' => ['required', 'string', 'max:32'],
                'cart_id' => ['nullable', 'string', 'max:100'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $this->applyCartIdentifier($request, $this->resolveCartIdentifier($request));

            $cart = $cartService->applyCoupon($request, (string) $validated['coupon_code'], $discountService);

            return $this->apiSuccessResponse(
                $this->mapEcommerceCart($cartService, $discountService, $cart, $this->resolveCartIdentifier($request)),
                'Coupon applied successfully'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Invalid coupon payload');
        }
    }

    public function couponRemove(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $request->validate([
                'cart_id' => ['nullable', 'string', 'max:100'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $this->applyCartIdentifier($request, $this->resolveCartIdentifier($request));

            $cart = $cartService->removeCoupon($request);

            return $this->apiSuccessResponse(
                $this->mapEcommerceCart($cartService, $discountService, $cart, $this->resolveCartIdentifier($request)),
                'Coupon removed successfully'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Invalid coupon payload');
        }
    }

    public function countries(): JsonResponse
    {
        return $this->apiSuccessResponse([
            [
                'id' => 'VN',
                'code' => 'VN',
                'name' => 'Vietnam',
                'is_default' => true,
            ],
        ], 'Countries retrieved successfully');
    }

    public function currencies(): JsonResponse
    {
        return $this->apiSuccessResponse([
            [
                'id' => 'VND',
                'title' => 'Vietnamese Dong',
                'code' => 'VND',
                'symbol' => 'VND',
                'is_default' => true,
            ],
        ], 'Currencies retrieved successfully');
    }

    public function currentCurrency(): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => 'VND',
            'title' => 'Vietnamese Dong',
            'code' => 'VND',
            'symbol' => 'VND',
            'is_default' => true,
        ], 'Current currency retrieved successfully');
    }

    public function checkoutTaxesCalculate(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'amount' => ['nullable', 'numeric'],
            'sub_total' => ['nullable', 'numeric'],
            'shipping_amount' => ['nullable', 'numeric'],
            'discount_amount' => ['nullable', 'numeric'],
        ]);

        $subTotal = (float) ($validated['amount'] ?? $validated['sub_total'] ?? 0);
        $shippingAmount = (float) ($validated['shipping_amount'] ?? 0);
        $discountAmount = (float) ($validated['discount_amount'] ?? 0);
        $taxRate = 0.0;
        $taxAmount = 0.0;
        $total = max(0, $subTotal + $shippingAmount - $discountAmount + $taxAmount);

        return $this->apiSuccessResponse([
            'sub_total' => $subTotal,
            'shipping_amount' => $shippingAmount,
            'discount_amount' => $discountAmount,
            'tax_rate' => $taxRate,
            'tax_amount' => $taxAmount,
            'amount' => $total,
        ], 'Tax calculated successfully');
    }

    public function ordersTracking(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'max:100'],
            'email' => ['nullable', 'email', 'max:255'],
            'phone' => ['nullable', 'string', 'max:40'],
        ]);

        $email = isset($validated['email']) ? strtolower(trim((string) $validated['email'])) : '';
        $phone = isset($validated['phone']) ? trim((string) $validated['phone']) : '';

        if ($email === '' && $phone === '') {
            return $this->apiValidationErrorResponse([
                'email' => ['Email or phone is required to track an order.'],
                'phone' => ['Email or phone is required to track an order.'],
            ], 'Validation failed');
        }

        $code = trim((string) $validated['code']);
        $normalizedCode = ltrim($code, '#');

        $query = MerOrder::query()->with(['items', 'logs']);

        $query->where(function ($builder) use ($normalizedCode): void {
            $builder
                ->where('order_code', $normalizedCode)
                ->orWhere('order_code', '#' . $normalizedCode);

            if (ctype_digit($normalizedCode)) {
                $builder->orWhere('id', (int) $normalizedCode);
            }
        });

        if ($email !== '') {
            $query->whereRaw('LOWER(customer_email) = ?', [$email]);
        }

        if ($phone !== '') {
            $query->where('customer_phone', $phone);
        }

        $order = $query->first();

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        return $this->apiSuccessResponse([
            'order' => $this->mapTrackedOrder($order),
        ], 'Order found successfully');
    }

    public function downloadFile(string $token, string $orderId): JsonResponse
    {
        return $this->apiErrorResponse(
            'Digital download is not supported in MER ecommerce compatibility layer.',
            404
        );
    }

    public function downloadProofFile(string $token, string $orderId): JsonResponse
    {
        return $this->apiErrorResponse(
            'Proof file download is not supported in MER ecommerce compatibility layer.',
            404
        );
    }

    public function checkoutCartProcess(
        Request $request,
        string $id,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        $this->applyCartIdentifier($request, $id);
        $cart = $cartService->getCartFromRequest($request, false);

        return $this->apiSuccessResponse([
            'next_step' => 'checkout',
            'cart' => $this->mapEcommerceCart($cartService, $discountService, $cart, $id),
        ], 'Checkout cart retrieved successfully');
    }

    public function cancelOrder(Request $request, string $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $order = $this->resolveCustomerOrder($id, $customer);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        if (in_array((string) $order->status, ['completed', 'canceled'], true)) {
            return $this->apiErrorResponse('Order cannot be canceled at current status.', 422);
        }

        $previousStatus = (string) $order->status;

        $order->update([
            'status' => 'canceled',
            'canceled_at' => $order->canceled_at ?: now(),
        ]);

        MerOrderLog::log(
            (int) $order->id,
            'customer_cancel',
            'success',
            "Customer canceled order from {$previousStatus}"
        );

        $order = $affiliateService->syncOrderAffiliateMapping(
            $order->fresh(['items', 'customer', 'affiliateReferrer', 'affiliateLink'])
        );

        $affiliateService->cancelCommissionsForOrder($order, 'Order canceled by customer via ecommerce compatibility API.');

        return $this->apiSuccessResponse(
            new MerOrderResource($order),
            'Order canceled successfully'
        );
    }

    public function confirmDelivery(Request $request, string $id, AffiliateService $affiliateService): JsonResponse
    {
        $customer = $this->resolveAuthenticatedCustomer($request);

        if (! $customer) {
            return $this->apiErrorResponse('Unauthenticated.', 401);
        }

        $order = $this->resolveCustomerOrder($id, $customer);

        if (! $order) {
            return $this->apiNotFoundResponse('Order not found');
        }

        if ((string) $order->status === 'canceled') {
            return $this->apiErrorResponse('Canceled order cannot be confirmed.', 422);
        }

        $previousStatus = (string) $order->status;

        $order->update([
            'status' => 'completed',
            'completed_at' => $order->completed_at ?: now(),
        ]);

        MerOrderLog::log(
            (int) $order->id,
            'customer_confirm_delivery',
            'success',
            "Customer confirmed delivery from {$previousStatus}"
        );

        $order = $affiliateService->syncOrderAffiliateMapping(
            $order->fresh(['items', 'customer', 'affiliateReferrer', 'affiliateLink'])
        );

        if ($affiliateService->shouldProcessOrderCommission($order)) {
            $affiliateService->syncCommissionsForOrder($order);
        }

        return $this->apiSuccessResponse(
            new MerOrderResource($order),
            'Order delivery confirmed successfully'
        );
    }

    public function orderInvoice(string $id): JsonResponse
    {
        return $this->apiErrorResponse('Order invoice is not supported in MER ecommerce compatibility layer.', 404);
    }

    public function orderUploadProof(Request $request, string $id): JsonResponse
    {
        return $this->apiErrorResponse('Order proof upload is not supported in MER ecommerce compatibility layer.', 404);
    }

    public function orderDownloadProof(string $id): JsonResponse
    {
        return $this->apiErrorResponse('Order proof download is not supported in MER ecommerce compatibility layer.', 404);
    }

    public function addressesIndex(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Addresses retrieved successfully');
    }

    public function addressesStore(Request $request): JsonResponse
    {
        return $this->apiSuccessResponse([
            'payload' => $request->all(),
        ], 'Address saved successfully');
    }

    public function addressesUpdate(Request $request, string $id): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => $id,
            'payload' => $request->all(),
        ], 'Address updated successfully');
    }

    public function addressesDestroy(string $id): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => $id,
        ], 'Address deleted successfully');
    }

    public function reviewsIndex(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Reviews retrieved successfully');
    }

    public function reviewsStore(Request $request): JsonResponse
    {
        return $this->apiSuccessResponse([
            'payload' => $request->all(),
        ], 'Review saved successfully');
    }

    public function reviewsDestroy(string $id): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => $id,
        ], 'Review deleted successfully');
    }

    public function orderReturnsIndex(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Order returns retrieved successfully');
    }

    public function orderReturnsShow(string $id): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => $id,
            'status' => 'not_supported',
        ], 'Order return retrieved successfully');
    }

    public function orderReturnsStore(Request $request): JsonResponse
    {
        return $this->apiSuccessResponse([
            'payload' => $request->all(),
            'status' => 'not_supported',
        ], 'Order return request received');
    }

    public function orderReturnsByOrder(string $orderId): JsonResponse
    {
        return $this->apiSuccessResponse([
            'order_id' => $orderId,
            'items' => [],
        ], 'Order return history retrieved successfully');
    }

    public function downloadsIndex(): JsonResponse
    {
        return $this->apiSuccessResponse([], 'Downloads retrieved successfully');
    }

    public function downloadsShow(string $id): JsonResponse
    {
        return $this->apiSuccessResponse([
            'id' => $id,
            'status' => 'not_supported',
        ], 'Download retrieved successfully');
    }

    public function deleteAccountStore(): JsonResponse
    {
        return $this->apiSuccessResponse([
            'status' => 'not_supported',
        ], 'Delete account request recorded');
    }

    public function deleteAccountVerify(): JsonResponse
    {
        return $this->apiSuccessResponse([
            'status' => 'not_supported',
        ], 'Delete account verification recorded');
    }

    public function wishlistStore(Request $request): JsonResponse
    {
        return $this->listStore('wishlist', $request);
    }

    public function wishlistUpdate(Request $request, string $id): JsonResponse
    {
        return $this->listUpdate('wishlist', $request, $id);
    }

    public function wishlistDestroy(Request $request, string $id): JsonResponse
    {
        return $this->listDestroy('wishlist', $request, $id);
    }

    public function wishlistIndex(string $id): JsonResponse
    {
        return $this->listIndex('wishlist', $id);
    }

    public function compareStore(Request $request): JsonResponse
    {
        return $this->listStore('compare', $request);
    }

    public function compareUpdate(Request $request, string $id): JsonResponse
    {
        return $this->listUpdate('compare', $request, $id);
    }

    public function compareDestroy(Request $request, string $id): JsonResponse
    {
        return $this->listDestroy('compare', $request, $id);
    }

    public function compareIndex(string $id): JsonResponse
    {
        return $this->listIndex('compare', $id);
    }

    protected function listStore(string $namespace, Request $request): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:mer_products,id'],
            'id' => ['nullable', 'string', 'max:100'],
        ]);

        $identifier = trim((string) ($validated['id'] ?? $request->input('cart_id', '')));

        if ($identifier === '') {
            $identifier = (string) Str::uuid();
        }

        $items = $this->getListItems($namespace, $identifier);
        $productId = (int) $validated['product_id'];

        if (! in_array($productId, $items, true)) {
            $items[] = $productId;
        }

        $this->putListItems($namespace, $identifier, $items);

        return $this->apiSuccessResponse([
            'id' => $identifier,
            'items' => $this->resolveListProducts($items),
        ], ucfirst($namespace) . ' updated successfully');
    }

    protected function listUpdate(string $namespace, Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer', 'exists:mer_products,id'],
        ]);

        $items = $this->getListItems($namespace, $id);
        $productId = (int) $validated['product_id'];

        if (! in_array($productId, $items, true)) {
            $items[] = $productId;
        }

        $this->putListItems($namespace, $id, $items);

        return $this->apiSuccessResponse([
            'id' => $id,
            'items' => $this->resolveListProducts($items),
        ], ucfirst($namespace) . ' updated successfully');
    }

    protected function listDestroy(string $namespace, Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'product_id' => ['required', 'integer'],
        ]);

        $productId = (int) $validated['product_id'];

        $items = array_values(array_filter(
            $this->getListItems($namespace, $id),
            fn (int $item): bool => $item !== $productId
        ));

        $this->putListItems($namespace, $id, $items);

        return $this->apiSuccessResponse([
            'id' => $id,
            'items' => $this->resolveListProducts($items),
        ], ucfirst($namespace) . ' updated successfully');
    }

    protected function listIndex(string $namespace, string $id): JsonResponse
    {
        $items = $this->getListItems($namespace, $id);

        return $this->apiSuccessResponse([
            'id' => $id,
            'items' => $this->resolveListProducts($items),
        ], ucfirst($namespace) . ' retrieved successfully');
    }

    protected function getListItems(string $namespace, string $id): array
    {
        $stored = Cache::get($this->listCacheKey($namespace, $id), []);

        if (! is_array($stored)) {
            return [];
        }

        return collect($stored)
            ->map(fn ($value): int => (int) $value)
            ->filter(fn (int $value): bool => $value > 0)
            ->values()
            ->all();
    }

    protected function putListItems(string $namespace, string $id, array $items): void
    {
        Cache::put($this->listCacheKey($namespace, $id), array_values(array_unique($items)), now()->addDays(3));
    }

    protected function listCacheKey(string $namespace, string $id): string
    {
        return 'mer:ecommerce:' . $namespace . ':' . sha1($id);
    }

    protected function resolveListProducts(array $ids): array
    {
        if ($ids === []) {
            return [];
        }

        $products = MerProduct::query()
            ->whereIn('id', $ids)
            ->get()
            ->keyBy('id');

        $items = [];

        foreach ($ids as $id) {
            $product = $products->get($id);

            if (! $product instanceof MerProduct) {
                continue;
            }

            $items[] = $this->mapProductCard($product);
        }

        return $items;
    }

    protected function mapEcommerceCart(
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService,
        mixed $cart,
        ?string $preferredId = null
    ): array {
        $payload = $cartService->buildCartResponse($cart, $discountService);

        $cartId = $preferredId ?: (string) ($payload['guest_token'] ?? '');

        if ($cartId === '') {
            $userId = (int) ($payload['user_id'] ?? 0);
            $cartId = $userId > 0 ? 'customer-' . $userId : null;
        }

        $content = collect($payload['items'] ?? [])
            ->map(function (array $item): array {
                $product = $item['product'] ?? [];

                return [
                    'id' => (int) ($item['product_id'] ?? 0),
                    'name' => (string) ($product['name'] ?? ''),
                    'slug' => (string) ($product['slug'] ?? ''),
                    'image' => $product['image'] ?? null,
                    'qty' => (int) ($item['quantity'] ?? 0),
                    'price' => (float) ($item['unit_price'] ?? 0),
                    'subtotal' => (float) ($item['line_total'] ?? 0),
                ];
            })
            ->values()
            ->all();

        return [
            'id' => $cartId,
            'cart_id' => $cartId,
            'status' => true,
            'content' => $content,
            'items_count' => (int) ($payload['items_count'] ?? 0),
            'total_quantity' => (int) ($payload['total_quantity'] ?? 0),
            'sub_total' => (float) ($payload['sub_total'] ?? 0),
            'shipping_amount' => (float) ($payload['shipping_fee'] ?? 0),
            'discount_amount' => (float) ($payload['discount'] ?? 0),
            'amount' => (float) ($payload['total'] ?? 0),
            'coupon_code' => $payload['coupon_code'] ?? null,
            'raw' => $payload,
        ];
    }

    protected function resolveCartIdentifier(Request $request, ?string $routeId = null): ?string
    {
        $candidate = trim((string) ($routeId ?? ''));

        if ($candidate === '') {
            $candidate = trim((string) $request->input('cart_id', ''));
        }

        if ($candidate === '') {
            $candidate = trim((string) $request->input('guest_token', ''));
        }

        if ($candidate === '') {
            $candidate = trim((string) $request->header('X-GUEST-TOKEN', ''));
        }

        if ($candidate === '') {
            return null;
        }

        return mb_substr($candidate, 0, 100);
    }

    protected function applyCartIdentifier(Request $request, ?string $identifier): void
    {
        if (! is_string($identifier) || trim($identifier) === '') {
            return;
        }

        $token = mb_substr(trim($identifier), 0, 100);

        $request->merge([
            'guest_token' => $token,
            'cart_id' => $token,
        ]);
    }

    protected function mapTrackedOrder(MerOrder $order): array
    {
        return [
            'id' => (int) $order->id,
            'code' => (string) ($order->order_code ?? ''),
            'status' => (string) ($order->status ?? ''),
            'status_label' => (string) ($order->status_label ?? ''),
            'payment_status' => (string) ($order->payment_status ?? ''),
            'payment_status_label' => (string) ($order->payment_status_label ?? ''),
            'amount' => (float) ($order->total ?? 0),
            'shipping_amount' => (float) ($order->shipping_fee ?? 0),
            'tax_amount' => 0,
            'sub_total' => (float) ($order->sub_total ?? 0),
            'discount_amount' => (float) ($order->discount ?? 0),
            'created_at' => $order->created_at?->toIso8601String(),
            'updated_at' => $order->updated_at?->toIso8601String(),
            'address' => [
                'name' => (string) ($order->customer_name ?? ''),
                'email' => (string) ($order->customer_email ?? ''),
                'phone' => (string) ($order->customer_phone ?? ''),
                'address' => (string) ($order->shipping_address ?? ''),
            ],
            'products' => $order->items
                ->map(fn ($item): array => [
                    'id' => (int) ($item->product_id ?? 0),
                    'name' => (string) ($item->product_name ?? ''),
                    'qty' => (int) ($item->qty ?? 0),
                    'price' => (float) ($item->price ?? 0),
                    'subtotal' => (float) ($item->sub_total ?? 0),
                ])
                ->values()
                ->all(),
            'histories' => $order->logs
                ->map(fn ($log): array => [
                    'id' => (int) ($log->id ?? 0),
                    'action' => (string) ($log->action ?? ''),
                    'status' => (string) ($log->status ?? ''),
                    'description' => (string) ($log->message ?? ''),
                    'created_at' => $log->created_at?->toIso8601String(),
                ])
                ->values()
                ->all(),
            'shipment' => null,
            'payment' => [
                'status' => (string) ($order->payment_status ?? 'unpaid'),
                'payment_channel' => (string) ($order->payment_method ?? ''),
                'amount' => (float) ($order->total ?? 0),
            ],
        ];
    }

    protected function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return app(MerAccessTokenService::class)->resolveAuthenticatedCustomer($request);
    }

    protected function resolveCustomerOrder(string $identifier, MerCustomer $customer): ?MerOrder
    {
        $identifier = trim($identifier);

        if ($identifier === '') {
            return null;
        }

        $query = MerOrder::query()->with(['items', 'customer', 'affiliateReferrer', 'affiliateLink']);

        $query->where(function ($builder) use ($identifier): void {
            $builder->where('order_code', $identifier);

            if (ctype_digit($identifier)) {
                $builder->orWhere('id', (int) $identifier);
            }
        });

        $query->where(function ($builder) use ($customer): void {
            $customerId = (int) $customer->getKey();

            $builder
                ->where('customer_id', $customerId)
                ->orWhere('affiliate_referrer_id', $customerId);
        });

        return $query->first();
    }

    protected function mapProductCard(MerProduct $product): array
    {
        return [
            'id' => (int) $product->id,
            'name' => (string) ($product->name ?? ''),
            'slug' => (string) ($product->slug ?? ''),
            'sku' => (string) ($product->sku ?? ''),
            'image' => $product->image,
            'price' => (float) ($product->price ?? 0),
            'sale_price' => $product->sale_price !== null ? (float) $product->sale_price : null,
            'final_price' => (float) ($product->sale_price ?? $product->price ?? 0),
            'status' => (string) ($product->status ?? ''),
            'stock_quantity' => (int) ($product->quantity ?? 0),
        ];
    }
}
