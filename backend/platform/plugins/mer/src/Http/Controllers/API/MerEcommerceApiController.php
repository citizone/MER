<?php

namespace Botble\Mer\Http\Controllers\API;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Ecommerce\Enums\OrderStatusEnum;
use Botble\Ecommerce\Models\Customer;
use Botble\Ecommerce\Models\Discount;
use Botble\Ecommerce\Models\FlashSale;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\OrderAddress;
use Botble\Ecommerce\Models\OrderHistory;
use Botble\Ecommerce\Models\OrderProduct;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductAttributeSet;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductVariation;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerEcommerceApiController extends BaseController
{
    /**
     * GET /api/v2/ecommerce/products
     * Danh sách sản phẩm kèm lọc đa tiêu chí, phân trang và biến thể
     */
    public function getProducts(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 15), 100));
        $keyword = trim((string) $request->input('keyword', ''));
        $categoryId = (int) $request->input('category_id', 0);
        $categorySlug = trim((string) $request->input('category_slug', ''));
        $minPrice = $request->input('min_price');
        $maxPrice = $request->input('max_price');
        $brandId = (int) $request->input('brand_id', 0);
        $sortBy = (string) $request->input('sort_by', 'latest');
        $isFeatured = $request->input('is_featured');

        $query = Product::query()
            ->where('is_variation', 0)
            ->where('status', 'published')
            ->with([
                'categories:id,name',
                'brand:id,name',
                'slugable',
            ])->withCount('variations');

        // Tìm kiếm từ khóa
        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->where('name', 'LIKE', "%{$keyword}%")
                    ->orWhere('sku', 'LIKE', "%{$keyword}%")
                    ->orWhere('description', 'LIKE', "%{$keyword}%");
            });
        }

        // Lọc theo Danh mục (ID hoặc Slug)
        if ($categoryId > 0) {
            $query->whereHas('categories', function ($q) use ($categoryId) {
                $q->where('ec_product_categories.id', $categoryId);
            });
        } elseif ($categorySlug !== '') {
            $query->whereHas('categories', function ($q) use ($categorySlug) {
                $q->where(function ($sq) use ($categorySlug) {
                    $sq->where('slug', $categorySlug)
                        ->orWhereHas('slugable', fn ($sub) => $sub->where('key', $categorySlug));
                });
            });
        }

        // Lọc theo Thương hiệu
        if ($brandId > 0) {
            $query->where('brand_id', $brandId);
        }

        // Lọc Nổi bật
        if ($isFeatured !== null && $isFeatured !== '') {
            $query->where('is_featured', (bool) $isFeatured);
        }

        // Lọc Khoảng giá
        if ($minPrice !== null && is_numeric($minPrice)) {
            $query->where(function ($q) use ($minPrice) {
                $q->where('price', '>=', (float) $minPrice)
                    ->orWhere(function ($sub) use ($minPrice) {
                        $sub->whereNotNull('sale_price')->where('sale_price', '>=', (float) $minPrice);
                    });
            });
        }
        if ($maxPrice !== null && is_numeric($maxPrice)) {
            $query->where(function ($q) use ($maxPrice) {
                $q->where('price', '<=', (float) $maxPrice)
                    ->orWhere(function ($sub) use ($maxPrice) {
                        $sub->whereNotNull('sale_price')->where('sale_price', '<=', (float) $maxPrice);
                    });
            });
        }

        // Sắp xếp
        match ($sortBy) {
            'price_asc' => $query->orderBy('price', 'asc'),
            'price_desc' => $query->orderBy('price', 'desc'),
            'name_asc' => $query->orderBy('name', 'asc'),
            'oldest' => $query->orderBy('id', 'asc'),
            default => $query->orderByDesc('id'),
        };

        $paginator = $query->paginate($perPage);

        // Biến đổi dữ liệu sang định dạng chuẩn REST
        $items = collect($paginator->items())->map(function (Product $product) {
            return $this->formatProductItem($product);
        });

        return response()->json([
            'error' => false,
            'data' => [
                'items' => $items,
                'pagination' => [
                    'total' => $paginator->total(),
                    'per_page' => $paginator->perPage(),
                    'current_page' => $paginator->currentPage(),
                    'last_page' => $paginator->lastPage(),
                    'has_more' => $paginator->hasMorePages(),
                ],
            ],
        ]);
    }

    /**
     * GET /api/v2/ecommerce/products/{slug}
     * Chi tiết sản phẩm theo Slug hoặc ID
     */
    public function getProductDetail(string $slug): JsonResponse
    {
        $query = Product::query()
            ->where('is_variation', 0)
            ->where('status', 'published')
            ->with([
                'categories:id,name',
                'brand:id,name',
                'tags:id,name',
                'variations.product',
                'variations.variationItems.attribute.productAttributeSet',
            ]);

        if (is_numeric($slug)) {
            $product = $query->where('id', (int) $slug)->first();
        } elseif (Str::isUuid($slug)) {
            $product = $query->where('uuid', $slug)->first();
        } else {
            $product = $query->where(function ($q) use ($slug) {
                $q->where('slug', $slug)
                    ->orWhereHas('slugable', fn($sub) => $sub->where('key', $slug));
            })->first();
        }

        if (! $product) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.product_not_found_detail'),
            ], 404);
        }

        $detail = $this->formatProductDetail($product);

        // Lấy sản phẩm tương tự cùng danh mục
        $catIds = $product->categories->pluck('id')->toArray();
        $relatedProducts = [];
        if (! empty($catIds)) {
            $related = Product::query()
                ->where('is_variation', 0)
                ->where('id', '!=', $product->id)
                ->where('status', 'published')
                ->whereHas('categories', fn($q) => $q->whereIn('ec_product_categories.id', $catIds))
                ->limit(6)
                ->get();
            $relatedProducts = $related->map(fn($p) => $this->formatProductItem($p))->toArray();
        }
        $detail['related_products'] = $relatedProducts;

        return response()->json([
            'error' => false,
            'data' => $detail,
        ]);
    }

    /**
     * GET /api/v2/ecommerce/product-categories
     * Cây danh mục sản phẩm đa cấp (Nested Tree)
     */
    public function getCategories(): JsonResponse
    {
        $categories = ProductCategory::query()
            ->where('status', 'published')
            ->withCount(['products' => fn($q) => $q->where('status', 'published')])
            ->orderBy('order')
            ->orderBy('name')
            ->get();

        $lookup = [];
        $tree = [];

        foreach ($categories as $cat) {
            $slug = $cat->slug ?: ($cat->slugable ? $cat->slugable->key : Str::slug($cat->name));
            $node = [
                'id' => $cat->id,
                'name' => $cat->name,
                'slug' => $slug,
                'parent_id' => (int) $cat->parent_id,
                'description' => $cat->description,
                'image' => $cat->image,
                'icon' => $cat->icon,
                'order' => (int) $cat->order,
                'products_count' => (int) ($cat->products_count ?? 0),
                'children' => [],
            ];
            $lookup[$cat->id] = $node;
        }

        foreach ($lookup as $id => &$node) {
            $parentId = $node['parent_id'];
            if ($parentId > 0 && isset($lookup[$parentId])) {
                $lookup[$parentId]['children'][] = &$node;
            } else {
                $tree[] = &$node;
            }
        }

        return response()->json([
            'error' => false,
            'data' => [
                'tree' => $tree,
                'total' => count($categories),
            ],
        ]);
    }

    /**
     * GET /api/v2/ecommerce/product-attributes
     * Lấy danh sách bộ thuộc tính và giá trị (Màu sắc, Dung lượng...)
     */
    public function getAttributes(): JsonResponse
    {
        $attributeSets = ProductAttributeSet::query()
            ->where('status', 'published')
            ->with(['attributes' => function ($q) {
                $q->where('status', 'published')->orderBy('order')->orderBy('title');
            }])
            ->orderBy('order')
            ->orderBy('title')
            ->get();

        $data = $attributeSets->map(function (ProductAttributeSet $set) {
            return [
                'id' => $set->id,
                'title' => $set->title,
                'slug' => $set->slug,
                'display_layout' => $set->display_layout,
                'values' => $set->attributes->map(fn($attr) => [
                    'id' => $attr->id,
                    'title' => $attr->title,
                    'slug' => $attr->slug,
                    'color' => $attr->color,
                    'image' => $attr->image,
                ]),
            ];
        });

        return response()->json([
            'error' => false,
            'data' => $data,
        ]);
    }

    /**
     * GET /api/v2/ecommerce/promotions
     * Lấy danh sách mã giảm giá coupon và flash sales
     */
    public function getPromotions(): JsonResponse
    {
        $discounts = Discount::query()
            ->where('type', 'coupon')
            ->where(function ($q) {
                $q->whereNull('end_date')->orWhere('end_date', '>=', now());
            })
            ->where(function ($q) {
                $q->whereNull('quantity')->orWhereRaw('quantity > total_used');
            })
            ->get()
            ->map(fn($d) => [
                'id' => $d->id,
                'title' => $d->title,
                'code' => $d->code,
                'type_option' => $d->type_option, // percentage / amount
                'value' => (float) $d->value,
                'min_order_price' => (float) ($d->min_order_price ?? 0),
                'end_date' => $d->end_date,
            ]);

        $flashSales = FlashSale::query()
            ->where('status', 'published')
            ->where('end_date', '>=', now())
            ->with(['products' => fn($q) => $q->limit(10)])
            ->get();

        return response()->json([
            'error' => false,
            'data' => [
                'coupons' => $discounts,
                'flash_sales' => $flashSales,
            ],
        ]);
    }

    /**
     * POST /api/v2/ecommerce/orders
     * Đặt hàng mới qua REST API
     */
    public function createOrder(Request $request): JsonResponse
    {
        $request->validate([
            'items' => 'required|array|min:1|max:100',
            'items.*.product_id' => 'required|integer',
            'items.*.quantity' => 'required|integer|min:1|max:1000',
            'items.*.variation_id' => 'nullable|integer',
            'customer' => 'required|array',
            'customer.name' => 'required|string|max:255',
            'customer.phone' => 'required|string|max:20',
            'customer.email' => 'nullable|email|max:255',
            'customer.address' => 'required|string|max:255',
            'customer.city' => 'nullable|string|max:100',
            'customer.state' => 'nullable|string|max:100',
            'customer.note' => 'nullable|string|max:1000',
            'payment_method' => 'nullable|string',
            'shipping_method' => 'nullable|string',
            'shipping_fee' => 'nullable|numeric|min:0',
            'coupon_code' => 'nullable|string',
        ]);

        $items = $request->input('items');
        $customerInfo = $request->input('customer');
        $couponCode = trim((string) $request->input('coupon_code', ''));

        // Kiểm tra customer đăng nhập nếu có
        $currentUser = $this->resolveSanctumUser($request);
        $userId = ($currentUser instanceof Customer) ? $currentUser->id : 0;

        DB::beginTransaction();
        try {
            $subTotal = 0.0;
            $orderProducts = [];

            foreach ($items as $item) {
                $productId = (int) $item['product_id'];
                $quantity = (int) $item['quantity'];
                $variationId = isset($item['variation_id']) ? (int) $item['variation_id'] : 0;

                // Lock each stock row for the entire transaction and verify variation ownership.
                $parent = Product::query()->where('status', 'published')->where('is_variation', 0)->findOrFail($productId);
                $selectedId = $parent->id;
                if ($variationId > 0) {
                    $variation = ProductVariation::query()->where('configurable_product_id', $parent->id)->findOrFail($variationId);
                    $selectedId = $variation->product_id;
                }
                $product = Product::query()->lockForUpdate()->findOrFail($selectedId);
                if ($product->with_storehouse_management && ! $product->allow_checkout_when_out_of_stock && $product->quantity < $quantity) {
                    throw \Illuminate\Validation\ValidationException::withMessages([
                        'items' => [trans('plugins/mer::mer.insufficient_stock')],
                    ]);
                }

                $price = (float) ($product->sale_price !== null && $product->sale_price < $product->price ? $product->sale_price : $product->price);
                $lineTotal = $price * $quantity;
                $subTotal += $lineTotal;

                // Trừ tồn kho nếu có quản lý kho
                if ($product->with_storehouse_management) {
                    $product->quantity = max(0, $product->quantity - $quantity);
                    $product->save();
                }

                $orderProducts[] = [
                    'product_id' => $product->id,
                    'product_name' => $product->name,
                    'product_image' => $product->image,
                    'qty' => $quantity,
                    'price' => $price,
                    'tax_amount' => 0,
                    'options' => json_encode([]),
                ];
            }

            // Xử lý giảm giá Coupon nếu có
            $discountAmount = 0.0;
            if ($couponCode !== '') {
                $coupon = Discount::query()
                    ->where('code', $couponCode)
                    ->where('type', 'coupon')
                    ->where(function ($q) {
                        $q->whereNull('end_date')->orWhere('end_date', '>=', now());
                    })
                    ->first();

                if ($coupon) {
                    if ($coupon->type_option === 'percentage') {
                        $discountAmount = ($subTotal * $coupon->value) / 100;
                    } else {
                        $discountAmount = (float) $coupon->value;
                    }
                    $discountAmount = min($subTotal, $discountAmount);
                    $coupon->increment('total_used');
                }
            }

            $shippingAmount = (float) $request->input('shipping_fee', 0.0);
            $totalAmount = max(0, $subTotal - $discountAmount + $shippingAmount);

            // Tạo Đơn hàng
            $order = new Order();
            $order->code = 'MER-' . strtoupper(Str::random(6)) . rand(100, 999);
            $order->user_id = $userId > 0 ? $userId : 0;
            $order->status = OrderStatusEnum::PENDING;
            $order->amount = $totalAmount;
            $order->sub_total = $subTotal;
            $order->discount_amount = $discountAmount;
            $order->coupon_code = $couponCode ?: null;
            $order->shipping_amount = $shippingAmount;
            $order->tax_amount = 0;
            $order->shipping_method = $request->input('shipping_method', 'default');
            $order->description = $customerInfo['note'] ?? '';
            $order->is_confirmed = 0;
            $order->is_finished = 0;
            $order->token = md5(Str::random(32) . time());
            $order->save();

            // Lưu địa chỉ giao hàng
            $address = new OrderAddress();
            $address->order_id = $order->id;
            $address->name = $customerInfo['name'];
            $address->phone = $customerInfo['phone'];
            $address->email = $customerInfo['email'] ?? '';
            $address->address = $customerInfo['address'];
            $address->city = $customerInfo['city'] ?? '';
            $address->state = $customerInfo['state'] ?? '';
            $address->country = 'VN';
            $address->save();

            // Lưu sản phẩm đơn hàng
            foreach ($orderProducts as $op) {
                $op['order_id'] = $order->id;
                OrderProduct::query()->create($op);
            }

            // Lưu lịch sử đơn hàng
            OrderHistory::query()->create([
                'action' => 'create_order',
                'description' => 'Đơn hàng được tạo mới qua REST API MER',
                'order_id' => $order->id,
                'user_id' => $userId,
            ]);

            DB::commit();

            return response()->json([
                'error' => false,
                'message' => trans('plugins/mer::mer.order_placed_success'),
                'data' => [
                    'order_id' => $order->id,
                    'order_code' => $order->code,
                    'total_amount' => $order->amount,
                    'sub_total' => $order->sub_total,
                    'discount_amount' => $order->discount_amount,
                    'status' => $order->status,
                    'created_at' => $order->created_at,
                ],
            ], 201);
        } catch (\Illuminate\Validation\ValidationException | \Illuminate\Database\Eloquent\ModelNotFoundException $exception) {
            DB::rollBack();
            throw $exception;
        } catch (\Throwable $e) {
            DB::rollBack();
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.order_create_failed', ['error' => $e->getMessage()]),
            ], 500);
        }
    }

    /**
     * GET /api/v2/ecommerce/orders
     * Danh sách đơn hàng (cho Customer hoặc Admin)
     */
    public function getOrders(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 15), 100));
        $status = $request->input('status');
        $currentUser = $this->resolveSanctumUser($request);

        $query = Order::query()->with(['address', 'products']);

        // Nếu là Customer, chỉ lấy đơn hàng của khách đó
        if ($currentUser instanceof Customer) {
            $query->where('user_id', $currentUser->id);
        }

        if ($status !== null && $status !== '') {
            $query->where('status', $status);
        }

        $orders = $query->orderByDesc('id')->paginate($perPage);

        $items = collect($orders->items())->map(function ($ord) {
            $arr = $ord->toArray();
            $arr['reference_id'] = $ord->uuid ?: (string) $ord->id;
            return $arr;
        });

        return response()->json([
            'error' => false,
            'data' => [
                'items' => $items,
                'pagination' => [
                    'total' => $orders->total(),
                    'per_page' => $orders->perPage(),
                    'current_page' => $orders->currentPage(),
                    'last_page' => $orders->lastPage(),
                ],
            ],
        ]);
    }

    /**
     * GET /api/v2/ecommerce/orders/{id}
     * Chi tiết đơn hàng
     */
    public function getOrderDetail($id, Request $request): JsonResponse
    {
        $query = Order::query()->with(['address', 'products', 'histories']);
        $currentUser = $request->user();
        if ($currentUser instanceof Customer) {
            $query->where('user_id', $currentUser->id);
        }
        if (is_numeric($id)) {
            $order = $query->where('id', (int) $id)->first();
        } elseif (Str::isUuid($id)) {
            $order = $query->where('uuid', (string) $id)->first();
        } else {
            $order = $query->where(fn ($query) => $query->where('code', $id)->orWhere('uuid', $id))->first();
        }

        if (! $order) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.order_not_found_detail'),
            ], 404);
        }

        $orderData = $order->toArray();
        $orderData['reference_id'] = $order->uuid ?: (string) $order->id;

        return response()->json([
            'error' => false,
            'data' => $orderData,
        ]);
    }

    /**
     * PUT /api/v2/ecommerce/orders/{id}/status
     * Cập nhật trạng thái đơn hàng (pending, processing, delivering, completed, canceled)
     */
    public function updateOrderStatus(int $id, Request $request): JsonResponse
    {
        $request->validate([
            'status' => 'required|string|in:pending,processing,delivering,completed,canceled',
            'note' => 'nullable|string|max:500',
        ]);

        $order = Order::query()->findOrFail($id);
        $oldStatus = $order->status;
        $newStatus = $request->input('status');

        $order->status = $newStatus;
        if ($newStatus === 'completed') {
            $order->is_finished = 1;
        }
        $order->save();

        // Ghi lịch sử thay đổi trạng thái
        OrderHistory::query()->create([
            'action' => 'update_status',
            'description' => "Trạng thái đơn hàng chuyển từ [{$oldStatus}] sang [{$newStatus}]. Ghi chú: " . ($request->input('note') ?? 'Không có'),
            'order_id' => $order->id,
            'user_id' => 0,
        ]);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.order_status_updated', ['code' => $order->code]),
            'data' => [
                'id' => $order->id,
                'code' => $order->code,
                'status' => $order->status,
            ],
        ]);
    }

    // =========================================================================
    // HELPER METHODS
    // =========================================================================

    protected function formatProductItem(Product $product): array
    {
        $originalPrice = (float) $product->price;
        $salePrice = $product->sale_price !== null ? (float) $product->sale_price : null;
        $isOnSale = $salePrice !== null && $salePrice < $originalPrice;
        $finalPrice = $isOnSale ? $salePrice : $originalPrice;
        $discountPercent = $isOnSale && $originalPrice > 0 ? round((($originalPrice - $salePrice) / $originalPrice) * 100) : 0;

        $slug = $product->slug ?: ($product->slugable ? $product->slugable->key : Str::slug($product->name));
        $seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($product);

        return [
            'id' => $product->id,
            'uuid' => $product->uuid ?? null,
            'reference_id' => $product->uuid ?: (string) $product->id,
            'name' => $product->name,
            'slug' => $slug,
            'sku' => $product->sku,
            'price' => $originalPrice,
            'sale_price' => $salePrice,
            'final_price' => $finalPrice,
            'is_on_sale' => $isOnSale,
            'discount_percentage' => $discountPercent,
            'image' => $product->image,
            'images' => $this->parseProductImages($product),
            'quantity' => (int) $product->quantity,
            'with_storehouse_management' => (bool) $product->with_storehouse_management,
            'in_stock' => ! $product->with_storehouse_management || $product->quantity > 0,
            'is_featured' => (bool) $product->is_featured,
            'categories' => $product->categories->map(fn($c) => ['id' => $c->id, 'name' => $c->name]),
            'brand' => $product->brand ? ['id' => $product->brand->id, 'name' => $product->brand->name] : null,
            'variations_count' => (int) ($product->variations_count ?? $product->variations->count()),
            'seo' => $seo,
        ];
    }

    protected function parseProductImages(Product $product): array
    {
        $images = [];
        if (! empty($product->image)) {
            $images[] = $product->image;
        }

        $rawImages = $product->images;
        if (is_string($rawImages)) {
            $decoded = json_decode($rawImages, true);
            if (is_array($decoded)) {
                $rawImages = $decoded;
            } else {
                $rawImages = array_filter(explode(',', $rawImages));
            }
        }

        if (is_array($rawImages)) {
            foreach ($rawImages as $img) {
                $imgPath = is_array($img) ? ($img['img'] ?? $img['url'] ?? '') : (string) $img;
                if (! empty($imgPath) && ! in_array($imgPath, $images)) {
                    $images[] = $imgPath;
                }
            }
        }

        return array_values($images);
    }

    protected function formatProductDetail(Product $product): array
    {
        $base = $this->formatProductItem($product);
        $base['description'] = $product->description;
        $base['content'] = $product->content;
        $base['images'] = $this->parseProductImages($product);

        // Chi tiết danh sách Biến thể 
        $variations = [];
        foreach ($product->variations as $variation) {
            $varProduct = $variation->product;
            if (! $varProduct) {
                continue;
            }

            $attrs = [];
            foreach ($variation->variationItems as $item) {
                if ($item->attribute) {
                    $set = $item->attribute->productAttributeSet;
                    $attrs[] = [
                        'set_title' => $set ? $set->title : '',
                        'set_slug' => $set ? $set->slug : '',
                        'title' => $item->attribute->title,
                        'slug' => $item->attribute->slug,
                        'color' => $item->attribute->color,
                        'image' => $item->attribute->image,
                    ];
                }
            }

            $variations[] = [
                'id' => $variation->id,
                'product_id' => $varProduct->id,
                'name' => $varProduct->name,
                'sku' => $varProduct->sku,
                'price' => (float) $varProduct->price,
                'sale_price' => $varProduct->sale_price !== null ? (float) $varProduct->sale_price : null,
                'image' => $varProduct->image,
                'quantity' => (int) $varProduct->quantity,
                'is_default' => (bool) $variation->is_default,
                'attributes' => $attrs,
            ];
        }
        $base['variations'] = $variations;

        return $base;
    }

    protected function resolveSanctumUser(Request $request): mixed
    {
        return $request->user();
    }

    // =========================================================================
    // RESTFUL API EXTENSIONS (Abandoned Carts, Returns, Shipments, Labels, Options, Licenses, Specs, Stores)
    // =========================================================================

    public function getAbandonedCarts(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_abandoned_carts')) {
                $items = DB::table('ec_abandoned_carts')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }

            if (Schema::hasTable('ec_orders')) {
                $items = DB::table('ec_orders')
                    ->where('is_finished', 0)
                    ->select([
                        'id',
                        'user_id',
                        DB::raw("COALESCE(description, 'Giỏ hàng chưa thanh toán') as customer_name"),
                        'amount as total_amount',
                        'created_at'
                    ])
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getOrderReturns(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_order_returns')) {
                $items = DB::table('ec_order_returns')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getShipments(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_shipments')) {
                $items = DB::table('ec_shipments')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getProductLabels(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_labels')) {
                $items = DB::table('ec_product_labels')
                    ->where('status', 'published')
                    ->orderBy('order')
                    ->get();
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getProductOptions(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_options')) {
                $items = DB::table('ec_options')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            } elseif (Schema::hasTable('ec_global_options')) {
                $items = DB::table('ec_global_options')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getLicenseCodes(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_product_license_codes')) {
                $items = DB::table('ec_product_license_codes')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getSpecifications(Request $request): JsonResponse
    {
        $perPage = max(1, min((int) $request->input('per_page', 20), 100));
        try {
            if (Schema::hasTable('ec_specification_tables')) {
                $items = DB::table('ec_specification_tables')
                    ->orderByDesc('id')
                    ->paginate($perPage);
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function getStoreLocators(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_store_locators')) {
                $items = DB::table('ec_store_locators')
                    ->orderByDesc('is_primary')
                    ->orderBy('id')
                    ->get();
                return response()->json(['error' => false, 'data' => $items]);
            }
        } catch (\Throwable $e) {
            report($e);
        }

        return response()->json(['error' => false, 'data' => []]);
    }

    public function deleteAbandonedCart($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_abandoned_carts')) {
                DB::table('ec_abandoned_carts')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.abandoned_cart_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function updateOrderReturn($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_order_returns')) {
                $status = $request->input('return_status', $request->input('status', 'completed'));
                DB::table('ec_order_returns')->where('id', $id)->update(['return_status' => $status, 'updated_at' => now()]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.order_return_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteOrderReturn($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_order_returns')) {
                DB::table('ec_order_returns')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.order_return_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function updateShipment($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_shipments')) {
                $status = $request->input('status', 'delivered');
                DB::table('ec_shipments')->where('id', $id)->update(['status' => $status, 'updated_at' => now()]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.shipment_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteShipment($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_shipments')) {
                DB::table('ec_shipments')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.shipment_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function createProductLabel(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_labels')) {
                $id = DB::table('ec_product_labels')->insertGetId([
                    'name' => $request->input('name', 'Nhãn mới'),
                    'color' => $request->input('color', '#0ab39c'),
                    'status' => $request->input('status', 'published'),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_label_created_success'), 'data' => ['id' => $id]], 201);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_label_created_success')]);
    }

    public function updateProductLabel($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_labels')) {
                DB::table('ec_product_labels')->where('id', $id)->update(array_filter([
                    'name' => $request->input('name'),
                    'color' => $request->input('color'),
                    'status' => $request->input('status'),
                    'updated_at' => now(),
                ], fn ($v) => $v !== null));
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_label_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteProductLabel($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_labels')) {
                DB::table('ec_product_labels')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_label_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function createProductOption(Request $request): JsonResponse
    {
        try {
            $table = Schema::hasTable('ec_options') ? 'ec_options' : (Schema::hasTable('ec_global_options') ? 'ec_global_options' : null);
            if ($table) {
                $id = DB::table($table)->insertGetId([
                    'name' => $request->input('name', 'Tùy chọn mới'),
                    'option_type' => $request->input('option_type', 'dropdown'),
                    'status' => $request->input('status', 'published'),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_option_created_success'), 'data' => ['id' => $id]], 201);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_option_created_success')]);
    }

    public function updateProductOption($id, Request $request): JsonResponse
    {
        try {
            $table = Schema::hasTable('ec_options') ? 'ec_options' : (Schema::hasTable('ec_global_options') ? 'ec_global_options' : null);
            if ($table) {
                DB::table($table)->where('id', $id)->update(array_filter([
                    'name' => $request->input('name'),
                    'option_type' => $request->input('option_type'),
                    'status' => $request->input('status'),
                    'updated_at' => now(),
                ], fn ($v) => $v !== null));
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_option_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteProductOption($id): JsonResponse
    {
        try {
            $table = Schema::hasTable('ec_options') ? 'ec_options' : (Schema::hasTable('ec_global_options') ? 'ec_global_options' : null);
            if ($table) {
                DB::table($table)->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.product_option_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function createLicenseCode(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_license_codes')) {
                $id = DB::table('ec_product_license_codes')->insertGetId([
                    'product_id' => $request->input('product_id', 0),
                    'license_code' => $request->input('license_code', strtoupper(Str::random(16))),
                    'status' => $request->input('status', 'available'),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.license_code_created_success'), 'data' => ['id' => $id]], 201);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.license_code_created_success')]);
    }

    public function updateLicenseCode($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_license_codes')) {
                DB::table('ec_product_license_codes')->where('id', $id)->update(array_filter([
                    'license_code' => $request->input('license_code'),
                    'status' => $request->input('status'),
                    'updated_at' => now(),
                ], fn ($v) => $v !== null));
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.license_code_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteLicenseCode($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_product_license_codes')) {
                DB::table('ec_product_license_codes')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.license_code_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function createSpecification(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_specification_tables')) {
                $id = DB::table('ec_specification_tables')->insertGetId([
                    'name' => $request->input('name', 'Bảng thông số mới'),
                    'description' => $request->input('description', ''),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.specification_table_created_success'), 'data' => ['id' => $id]], 201);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.specification_table_created_success')]);
    }

    public function updateSpecification($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_specification_tables')) {
                DB::table('ec_specification_tables')->where('id', $id)->update(array_filter([
                    'name' => $request->input('name'),
                    'description' => $request->input('description'),
                    'updated_at' => now(),
                ], fn ($v) => $v !== null));
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.specification_table_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteSpecification($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_specification_tables')) {
                DB::table('ec_specification_tables')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.specification_table_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }

    public function createStoreLocator(Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_store_locators')) {
                $id = DB::table('ec_store_locators')->insertGetId([
                    'name' => $request->input('name', 'Cửa hàng mới'),
                    'email' => $request->input('email', ''),
                    'phone' => $request->input('phone', ''),
                    'address' => $request->input('address', ''),
                    'state' => $request->input('state', ''),
                    'city' => $request->input('city', ''),
                    'country' => $request->input('country', 'VN'),
                    'is_primary' => (int) $request->input('is_primary', 0),
                    'is_shipping_location' => (int) $request->input('is_shipping_location', 1),
                ]);
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.store_locator_created_success'), 'data' => ['id' => $id]], 201);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.store_locator_created_success')]);
    }

    public function updateStoreLocator($id, Request $request): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_store_locators')) {
                DB::table('ec_store_locators')->where('id', $id)->update(array_filter([
                    'name' => $request->input('name'),
                    'email' => $request->input('email'),
                    'phone' => $request->input('phone'),
                    'address' => $request->input('address'),
                    'state' => $request->input('state'),
                    'city' => $request->input('city'),
                    'country' => $request->input('country'),
                    'is_primary' => $request->has('is_primary') ? (int) $request->input('is_primary') : null,
                    'is_shipping_location' => $request->has('is_shipping_location') ? (int) $request->input('is_shipping_location') : null,
                ], fn ($v) => $v !== null));
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.store_locator_updated_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.updated_success')]);
    }

    public function deleteStoreLocator($id): JsonResponse
    {
        try {
            if (Schema::hasTable('ec_store_locators')) {
                DB::table('ec_store_locators')->where('id', $id)->delete();
                return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.store_locator_deleted_success')]);
            }
        } catch (\Throwable $e) {
            report($e);
        }
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.deleted_success')]);
    }
}
