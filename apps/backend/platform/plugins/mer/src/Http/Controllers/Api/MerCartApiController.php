<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerOrderDetailResource;
use Botble\Mer\Services\AffiliateService;
use Botble\Mer\Services\MerCartService;
use Botble\Mer\Services\MerCheckoutDiscountService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Cart
 */
class MerCartApiController extends BaseApiController
{
    /**
     * Get current cart
     *
     * @queryParam guest_token string optional Guest token for non-login cart. Example: 7f3c2d06-6e90-49a2-9792-4ce16a2b0bb3
     */
    public function index(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        $cart = $cartService->getCartFromRequest($request, false);

        return $this->apiSuccessResponse(
            $cartService->buildCartResponse($cart, $discountService),
            'Lấy giỏ hàng thành công'
        );
    }

    /**
     * Add product to cart
     *
     * @bodyParam product_id integer required Product ID. Example: 80
     * @bodyParam quantity integer required Quantity to add. Example: 2
     * @bodyParam guest_token string optional Required if user is not logged in.
     */
    public function store(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        try {
            $validated = $request->validate([
                'product_id' => ['required', 'integer', 'exists:mer_products,id'],
                'quantity' => ['required', 'integer', 'min:1'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $cart = $cartService->addToCart(
                $request,
                (int) $validated['product_id'],
                (int) $validated['quantity']
            );

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Thêm sản phẩm vào giỏ hàng thành công',
                201
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu giỏ hàng không hợp lệ.');
        }
    }

    /**
     * Update cart item quantity by product_id
     *
     * @urlParam productId integer required Product ID. Example: 80
     * @bodyParam quantity integer required New quantity. Example: 3
     * @bodyParam guest_token string optional Required if user is not logged in.
     */
    public function updateItem(
        Request $request,
        int $productId,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        try {
            $validated = $request->validate([
                'quantity' => ['required', 'integer', 'min:1'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $cart = $cartService->updateQuantity($request, $productId, (int) $validated['quantity']);

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Cập nhật số lượng sản phẩm thành công'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu giỏ hàng không hợp lệ.');
        }
    }

    /**
     * Remove product from cart by product_id
     *
     * @urlParam productId integer required Product ID. Example: 80
     * @bodyParam guest_token string optional Required if user is not logged in.
     */
    public function destroyItem(
        Request $request,
        int $productId,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        try {
            $request->validate([
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $cart = $cartService->removeFromCart($request, $productId);

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Xóa sản phẩm khỏi giỏ hàng thành công'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu giỏ hàng không hợp lệ.');
        }
    }

    /**
     * Merge guest cart into user cart after login
     *
     * @bodyParam guest_token string required Guest token from localStorage.
     * @authenticated
     */
    public function merge(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse
    {
        try {
            $validated = $request->validate([
                'guest_token' => ['required', 'string', 'max:100'],
            ]);

            $customer = $cartService->resolveAuthenticatedCustomer($request);

            if (! $customer) {
                return $this->apiErrorResponse('Unauthorized', 401);
            }

            $cart = $cartService->mergeGuestCartToCustomer((string) $validated['guest_token'], $customer);

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Merge giỏ hàng thành công'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu merge cart không hợp lệ.');
        }
    }

    /**
     * Apply coupon code to current cart
     *
     * @bodyParam coupon_code string required Coupon code. Example: SAVE10
     * @bodyParam guest_token string optional Required if user is not logged in.
     */
    public function applyCoupon(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'coupon_code' => ['required', 'string', 'max:32'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $cart = $cartService->applyCoupon($request, (string) $validated['coupon_code'], $discountService);

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Áp dụng mã giảm giá thành công'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu coupon không hợp lệ.');
        }
    }

    /**
     * Remove coupon code from current cart
     *
     * @bodyParam guest_token string optional Required if user is not logged in.
     */
    public function removeCoupon(
        Request $request,
        MerCartService $cartService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $request->validate([
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $cart = $cartService->removeCoupon($request);

            return $this->apiSuccessResponse(
                $cartService->buildCartResponse($cart, $discountService),
                'Đã bỏ mã giảm giá khỏi giỏ hàng'
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu coupon không hợp lệ.');
        }
    }

    /**
     * Checkout from current cart
     *
     * @authenticated
     * @bodyParam shipping_address string required Full shipping address.
     * @bodyParam payment_method string required Payment method.
     * @bodyParam shipping_method string optional delivery or store_pickup.
     * @bodyParam shipping_fee number optional Shipping fee override. Can be negative when shipping is subsidized. Example: -20000
     * @bodyParam referral_code string optional Referral code.
     * @bodyParam affiliate_link_id integer optional Affiliate link ID.
     * @bodyParam note string optional Customer note.
     * @bodyParam guest_token string optional Guest token to merge before checkout.
     */
    public function checkout(
        Request $request,
        MerCartService $cartService,
        AffiliateService $affiliateService,
        MerCheckoutDiscountService $discountService
    ): JsonResponse {
        try {
            $validated = $request->validate([
                'shipping_address' => ['required', 'string'],
                'payment_method' => ['required', 'string', 'max:120'],
                'shipping_method' => ['nullable', 'string', 'in:delivery,store_pickup'],
                'shipping_fee' => ['nullable', 'numeric'],
                'coupon_code' => ['nullable', 'string', 'max:32'],
                'referral_code' => ['nullable', 'string', 'max:32'],
                'affiliate_link_id' => ['nullable', 'integer', 'exists:mer_affiliate_links,id'],
                'note' => ['nullable', 'string'],
                'guest_token' => ['nullable', 'string', 'max:100'],
            ]);

            $customer = $cartService->resolveAuthenticatedCustomer($request);

            if (! $customer) {
                return $this->apiErrorResponse('Unauthorized', 401);
            }

            $order = $cartService->checkout($customer, $validated, $affiliateService, $discountService);

            return $this->apiSuccessResponse(
                new MerOrderDetailResource($order),
                'Checkout thành công',
                201
            );
        } catch (ValidationException $exception) {
            return $this->apiValidationErrorResponse($exception->errors(), 'Dữ liệu checkout không hợp lệ.');
        }
    }
}
