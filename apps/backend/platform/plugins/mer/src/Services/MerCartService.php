<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerCart;
use Botble\Mer\Models\MerCartItem;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Services\Auth\MerAccessTokenService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class MerCartService
{
    public function __construct(protected MerAccessTokenService $accessTokenService)
    {
    }

    public function resolveAuthenticatedCustomer(Request $request): ?MerCustomer
    {
        $user = $request->user();

        if ($user instanceof MerCustomer) {
            return $user;
        }

        return $this->accessTokenService->resolveAuthenticatedCustomer($request);
    }

    public function resolveGuestToken(Request $request): ?string
    {
        $raw = $request->input('guest_token');

        if (! is_string($raw) || trim($raw) === '') {
            $raw = $request->query('guest_token');
        }

        if (! is_string($raw) || trim($raw) === '') {
            $raw = $request->header('X-GUEST-TOKEN');
        }

        if (! is_string($raw)) {
            return null;
        }

        $token = trim($raw);

        return $token === '' ? null : mb_substr($token, 0, 100);
    }

    public function getCartFromRequest(Request $request, bool $createIfMissing = false): ?MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if ($customer && $guestToken) {
            $this->mergeGuestCartToCustomer($guestToken, $customer);
        }

        if ($customer) {
            $query = MerCart::query()->where('user_id', $customer->getKey());

            $cart = $createIfMissing
                ? $query->firstOrCreate(['user_id' => $customer->getKey()], ['guest_token' => null])
                : $query->first();

            return $cart?->load(['items.product']);
        }

        if (! $guestToken) {
            return null;
        }

        $query = MerCart::query()->where('guest_token', $guestToken);

        $cart = $createIfMissing
            ? $query->firstOrCreate(['guest_token' => $guestToken], ['user_id' => null])
            : $query->first();

        return $cart?->load(['items.product']);
    }

    public function addToCart(Request $request, int $productId, int $quantity): MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if (! $customer && ! $guestToken) {
            throw ValidationException::withMessages([
                'guest_token' => ['guest_token là bắt buộc khi chưa đăng nhập.'],
            ]);
        }

        return DB::transaction(function () use ($customer, $guestToken, $productId, $quantity): MerCart {
            if ($customer && $guestToken) {
                $this->mergeGuestCartToCustomer($guestToken, $customer);
            }

            $cart = $this->resolveCartForMutation($customer, $guestToken, true);
            $product = $this->getPurchasableProduct($productId);

            $item = MerCartItem::query()
                ->where('cart_id', $cart->getKey())
                ->where('product_id', $product->getKey())
                ->lockForUpdate()
                ->first();

            $nextQuantity = ($item?->quantity ?? 0) + $quantity;
            $this->assertValidQuantity($product, $nextQuantity);

            if ($item) {
                $item->update(['quantity' => $nextQuantity]);
            } else {
                MerCartItem::query()->create([
                    'cart_id' => $cart->getKey(),
                    'product_id' => $product->getKey(),
                    'quantity' => $nextQuantity,
                ]);
            }

            return $cart->fresh(['items.product']);
        });
    }

    public function updateQuantity(Request $request, int $productId, int $quantity): MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if (! $customer && ! $guestToken) {
            throw ValidationException::withMessages([
                'guest_token' => ['guest_token là bắt buộc khi chưa đăng nhập.'],
            ]);
        }

        return DB::transaction(function () use ($customer, $guestToken, $productId, $quantity): MerCart {
            if ($customer && $guestToken) {
                $this->mergeGuestCartToCustomer($guestToken, $customer);
            }

            $cart = $this->resolveCartForMutation($customer, $guestToken, false);

            if (! $cart) {
                throw ValidationException::withMessages([
                    'cart' => ['Không tìm thấy giỏ hàng để cập nhật.'],
                ]);
            }

            $product = $this->getPurchasableProduct($productId);
            $this->assertValidQuantity($product, $quantity);

            $item = MerCartItem::query()
                ->where('cart_id', $cart->getKey())
                ->where('product_id', $product->getKey())
                ->lockForUpdate()
                ->first();

            if (! $item) {
                throw ValidationException::withMessages([
                    'product_id' => ['Sản phẩm chưa có trong giỏ hàng.'],
                ]);
            }

            $item->update(['quantity' => $quantity]);

            return $cart->fresh(['items.product']);
        });
    }

    public function removeFromCart(Request $request, int $productId): MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if (! $customer && ! $guestToken) {
            throw ValidationException::withMessages([
                'guest_token' => ['guest_token là bắt buộc khi chưa đăng nhập.'],
            ]);
        }

        return DB::transaction(function () use ($customer, $guestToken, $productId): MerCart {
            if ($customer && $guestToken) {
                $this->mergeGuestCartToCustomer($guestToken, $customer);
            }

            $cart = $this->resolveCartForMutation($customer, $guestToken, false);

            if (! $cart) {
                throw ValidationException::withMessages([
                    'cart' => ['Không tìm thấy giỏ hàng để xóa sản phẩm.'],
                ]);
            }

            MerCartItem::query()
                ->where('cart_id', $cart->getKey())
                ->where('product_id', $productId)
                ->delete();

            if ((int) MerCartItem::query()->where('cart_id', $cart->getKey())->count() === 0) {
                $cart->update(['coupon_code' => null]);
            }

            return $cart->fresh(['items.product']);
        });
    }

    public function applyCoupon(Request $request, string $couponCode, MerCheckoutDiscountService $discountService): MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if (! $customer && ! $guestToken) {
            throw ValidationException::withMessages([
                'guest_token' => ['guest_token là bắt buộc khi chưa đăng nhập.'],
            ]);
        }

        return DB::transaction(function () use ($customer, $guestToken, $couponCode, $discountService): MerCart {
            if ($customer && $guestToken) {
                $this->mergeGuestCartToCustomer($guestToken, $customer);
            }

            $cart = $this->resolveCartForMutation($customer, $guestToken, false);

            if (! $cart) {
                throw ValidationException::withMessages([
                    'cart' => ['Không tìm thấy giỏ hàng để áp mã giảm giá.'],
                ]);
            }

            $cart->load(['items.product']);

            if ($cart->items->isEmpty()) {
                throw ValidationException::withMessages([
                    'cart' => ['Giỏ hàng đang trống, không thể áp mã giảm giá.'],
                ]);
            }

            $subTotal = $this->calculateCartSubTotal($cart);
            $coupon = $discountService->previewCoupon($couponCode, $subTotal);

            if (! ($coupon['is_valid'] ?? false)) {
                throw ValidationException::withMessages([
                    'coupon_code' => [$coupon['message'] ?? 'Mã giảm giá không hợp lệ.'],
                ]);
            }

            $cart->update([
                'coupon_code' => $coupon['code'],
            ]);

            return $cart->fresh(['items.product']);
        });
    }

    public function removeCoupon(Request $request): MerCart
    {
        $customer = $this->resolveAuthenticatedCustomer($request);
        $guestToken = $this->resolveGuestToken($request);

        if (! $customer && ! $guestToken) {
            throw ValidationException::withMessages([
                'guest_token' => ['guest_token là bắt buộc khi chưa đăng nhập.'],
            ]);
        }

        return DB::transaction(function () use ($customer, $guestToken): MerCart {
            if ($customer && $guestToken) {
                $this->mergeGuestCartToCustomer($guestToken, $customer);
            }

            $cart = $this->resolveCartForMutation($customer, $guestToken, false);

            if (! $cart) {
                throw ValidationException::withMessages([
                    'cart' => ['Không tìm thấy giỏ hàng để xóa mã giảm giá.'],
                ]);
            }

            $cart->update(['coupon_code' => null]);

            return $cart->fresh(['items.product']);
        });
    }

    public function mergeGuestCartToCustomer(string $guestToken, MerCustomer $customer): MerCart
    {
        return DB::transaction(function () use ($guestToken, $customer): MerCart {
            $guestCart = MerCart::query()
                ->where('guest_token', $guestToken)
                ->lockForUpdate()
                ->first();

            $userCart = MerCart::query()
                ->where('user_id', $customer->getKey())
                ->lockForUpdate()
                ->first();

            if ($guestCart && $guestCart->user_id && (int) $guestCart->user_id !== (int) $customer->getKey()) {
                return ($userCart ?: MerCart::query()->create([
                    'user_id' => $customer->getKey(),
                    'guest_token' => null,
                ]))->load(['items.product']);
            }

            if (! $guestCart) {
                return ($userCart ?: MerCart::query()->create([
                    'user_id' => $customer->getKey(),
                    'guest_token' => null,
                ]))->load(['items.product']);
            }

            if (! $userCart) {
                $guestCart->update([
                    'user_id' => $customer->getKey(),
                    'guest_token' => null,
                ]);

                return $guestCart->fresh(['items.product']);
            }

            if ($guestCart->getKey() === $userCart->getKey()) {
                if ($userCart->guest_token !== null) {
                    $userCart->update(['guest_token' => null]);
                }

                return $userCart->fresh(['items.product']);
            }

            $guestItems = MerCartItem::query()
                ->where('cart_id', $guestCart->getKey())
                ->lockForUpdate()
                ->get();

            foreach ($guestItems as $guestItem) {
                $targetItem = MerCartItem::query()
                    ->where('cart_id', $userCart->getKey())
                    ->where('product_id', $guestItem->product_id)
                    ->lockForUpdate()
                    ->first();

                if ($targetItem) {
                    $targetItem->update([
                        'quantity' => $targetItem->quantity + $guestItem->quantity,
                    ]);

                    $guestItem->delete();

                    continue;
                }

                $guestItem->update(['cart_id' => $userCart->getKey()]);
            }

            if (! $userCart->coupon_code && $guestCart->coupon_code) {
                $userCart->update(['coupon_code' => $guestCart->coupon_code]);
            }

            $guestCart->delete();

            return $userCart->fresh(['items.product']);
        });
    }

    public function checkout(
        MerCustomer $customer,
        array $validated,
        AffiliateService $affiliateService,
        MerCheckoutDiscountService $discountService
    ): MerOrder
    {
        return DB::transaction(function () use ($customer, $validated, $affiliateService, $discountService): MerOrder {
            if (! empty($validated['guest_token'])) {
                $this->mergeGuestCartToCustomer((string) $validated['guest_token'], $customer);
            }

            $cart = MerCart::query()
                ->where('user_id', $customer->getKey())
                ->lockForUpdate()
                ->first();

            if (! $cart) {
                throw ValidationException::withMessages([
                    'cart' => ['Không tìm thấy giỏ hàng của người dùng.'],
                ]);
            }

            $cart->load(['items.product']);

            if ($cart->items->isEmpty()) {
                throw ValidationException::withMessages([
                    'cart' => ['Giỏ hàng đang trống, không thể checkout.'],
                ]);
            }

            $subTotal = 0;
            $orderItems = [];

            foreach ($cart->items as $cartItem) {
                $product = MerProduct::query()
                    ->whereKey((int) $cartItem->product_id)
                    ->lockForUpdate()
                    ->first();

                if (! $product) {
                    throw ValidationException::withMessages([
                        'items' => ['Một số sản phẩm trong giỏ hàng không còn tồn tại.'],
                    ]);
                }

                $this->assertProductAvailable($product);
                $this->assertValidQuantity($product, $cartItem->quantity);

                $unitPrice = $this->resolveUnitPrice($product);
                $lineTotal = $unitPrice * $cartItem->quantity;
                $subTotal += $lineTotal;

                $orderItems[] = [
                    'product_id' => $product->getKey(),
                    'product_name' => $product->name,
                    'product_sku' => $product->sku,
                    'qty' => $cartItem->quantity,
                    'price' => $unitPrice,
                    'sub_total' => $lineTotal,
                ];
            }

            $shippingMethod = (string) ($validated['shipping_method'] ?? 'delivery');
            $shippingFee = $this->resolveShippingFee($validated, $shippingMethod);
            $couponCode = $discountService->normalizeCouponCode(
                (string) ($validated['coupon_code'] ?? $cart->coupon_code ?? '')
            );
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
            } elseif ($referrer && $referralCode) {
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
                'discount' => $discount,
                'total' => round($total, 2),
                'commission_status' => 'pending',
                'note' => $validated['note'] ?? null,
                'metadata' => $this->buildOrderDiscountMetadata($coupon),
            ]);

            foreach ($orderItems as $orderItem) {
                MerOrderItem::query()->create(array_merge($orderItem, [
                    'order_id' => $order->getKey(),
                ]));

                if (! empty($orderItem['product_id'])) {
                    MerProduct::query()
                        ->whereKey((int) $orderItem['product_id'])
                        ->decrement('quantity', (int) $orderItem['qty']);
                }
            }

            $affiliateService->ensureOrderReferralHierarchy($order);
            $order = $affiliateService->syncOrderAffiliateMapping($order);

            MerOrderLog::log((int) $order->id, 'checkout_from_cart', 'success', 'Checkout thành công từ MER cart');

            $cart->items()->delete();
            $cart->update(['coupon_code' => null]);
            $cart->touch();

            return $order->load(['items', 'customer', 'affiliateReferrer', 'affiliateLink']);
        });
    }

    public function buildCartResponse(?MerCart $cart, ?MerCheckoutDiscountService $discountService = null): array
    {
        if (! $cart) {
            return [
                'id' => null,
                'user_id' => null,
                'guest_token' => null,
                'items_count' => 0,
                'total_quantity' => 0,
                'sub_total' => 0,
                'shipping_fee' => 0,
                'discount' => 0,
                'total' => 0,
                'coupon_code' => null,
                'coupon' => null,
                'items' => [],
            ];
        }

        $cart->loadMissing(['items.product']);
        $discountService ??= app(MerCheckoutDiscountService::class);

        $items = $cart->items->map(function (MerCartItem $item): array {
            $product = $item->product;
            $unitPrice = $product ? $this->resolveUnitPrice($product) : 0;

            return [
                'id' => (int) $item->id,
                'product_id' => (int) $item->product_id,
                'quantity' => (int) $item->quantity,
                'unit_price' => (float) $unitPrice,
                'line_total' => (float) round($unitPrice * $item->quantity, 2),
                'product' => $product ? [
                    'id' => (int) $product->id,
                    'name' => $product->name,
                    'slug' => $product->slug,
                    'sku' => $product->sku,
                    'image' => $product->image,
                    'price' => (float) $product->price,
                    'sale_price' => $product->sale_price !== null ? (float) $product->sale_price : null,
                    'final_price' => (float) $this->resolveUnitPrice($product),
                    'status' => $product->status,
                    'stock_quantity' => (int) $product->quantity,
                ] : null,
            ];
        })->values()->all();

        $totalQuantity = array_sum(array_column($items, 'quantity'));
        $subTotal = round((float) array_sum(array_column($items, 'line_total')), 2);
        $couponCode = $discountService->normalizeCouponCode((string) ($cart->coupon_code ?? ''));
        $coupon = $couponCode ? $discountService->previewCoupon($couponCode, $subTotal) : $discountService->previewCoupon(null, $subTotal);
        $discount = (float) ($coupon['discount_amount'] ?? 0);
        $shippingFee = 0;
        $total = max(0, $subTotal + $shippingFee - $discount);

        return [
            'id' => (int) $cart->id,
            'user_id' => $cart->user_id ? (int) $cart->user_id : null,
            'guest_token' => $cart->guest_token,
            'items_count' => count($items),
            'total_quantity' => (int) $totalQuantity,
            'sub_total' => (float) $subTotal,
            'shipping_fee' => (float) $shippingFee,
            'discount' => (float) $discount,
            'total' => (float) $total,
            'coupon_code' => $couponCode,
            'coupon' => $couponCode ? [
                'code' => $coupon['code'] ?? $couponCode,
                'is_valid' => (bool) ($coupon['is_valid'] ?? false),
                'message' => $coupon['message'] ?? null,
                'discount_amount' => (float) ($coupon['discount_amount'] ?? 0),
                'left_quantity' => $coupon['left_quantity'] ?? null,
            ] : null,
            'items' => $items,
            'created_at' => $cart->created_at?->toIso8601String(),
            'updated_at' => $cart->updated_at?->toIso8601String(),
        ];
    }

    protected function resolveCartForMutation(?MerCustomer $customer, ?string $guestToken, bool $createIfMissing): ?MerCart
    {
        if ($customer) {
            $query = MerCart::query()->where('user_id', $customer->getKey());

            return $createIfMissing
                ? $query->firstOrCreate(['user_id' => $customer->getKey()], ['guest_token' => null])
                : $query->first();
        }

        if (! $guestToken) {
            return null;
        }

        $query = MerCart::query()->where('guest_token', $guestToken);

        return $createIfMissing
            ? $query->firstOrCreate(['guest_token' => $guestToken], ['user_id' => null])
            : $query->first();
    }

    protected function getPurchasableProduct(int $productId): MerProduct
    {
        $product = MerProduct::query()->find($productId);

        if (! $product) {
            throw ValidationException::withMessages([
                'product_id' => ['Sản phẩm không tồn tại.'],
            ]);
        }

        $this->assertProductAvailable($product);

        return $product;
    }

    protected function assertProductAvailable(MerProduct $product): void
    {
        if ($product->status !== 'published') {
            throw ValidationException::withMessages([
                'product_id' => ['Sản phẩm hiện không khả dụng.'],
            ]);
        }

        if ((int) $product->quantity <= 0) {
            throw ValidationException::withMessages([
                'product_id' => ['Sản phẩm đã hết hàng.'],
            ]);
        }
    }

    protected function assertValidQuantity(MerProduct $product, int $quantity): void
    {
        if ($quantity < 1) {
            throw ValidationException::withMessages([
                'quantity' => ['Số lượng phải lớn hơn hoặc bằng 1.'],
            ]);
        }

        if ($quantity > (int) $product->quantity) {
            throw ValidationException::withMessages([
                'quantity' => ['Số lượng vượt quá tồn kho hiện tại.'],
            ]);
        }
    }

    protected function resolveUnitPrice(MerProduct $product): float
    {
        return (float) ($product->sale_price ?? $product->price ?? 0);
    }

    protected function calculateCartSubTotal(MerCart $cart): float
    {
        $subTotal = 0;

        foreach ($cart->items as $item) {
            if (! $item->product) {
                continue;
            }

            $unitPrice = $this->resolveUnitPrice($item->product);
            $subTotal += $unitPrice * $item->quantity;
        }

        return round($subTotal, 2);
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

    protected function buildOrderDiscountMetadata(array $coupon): ?array
    {
        if (! ($coupon['is_valid'] ?? false) || (float) ($coupon['discount_amount'] ?? 0) <= 0) {
            return null;
        }

        return [
            'discount' => [
                'discount_id' => (int) ($coupon['discount_id'] ?? 0),
                'coupon_code' => $coupon['code'] ?? null,
                'title' => $coupon['title'] ?? null,
                'type' => $coupon['type'] ?? null,
                'type_option' => $coupon['type_option'] ?? null,
                'value' => (float) ($coupon['value'] ?? 0),
                'amount' => (float) ($coupon['discount_amount'] ?? 0),
            ],
        ];
    }
}
