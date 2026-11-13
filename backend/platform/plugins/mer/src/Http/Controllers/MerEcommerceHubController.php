<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Ecommerce\Enums\OrderStatusEnum;
use Botble\Ecommerce\Models\Discount;
use Botble\Ecommerce\Models\FlashSale;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductAttribute;
use Botble\Ecommerce\Models\ProductAttributeSet;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerEcommerceHubController extends BaseController
{
    // =========================================================================
    // 1. DANH MỤC SẢN PHẨM ĐA CẤP (PRODUCT CATEGORIES)
    // =========================================================================

    public function categoriesData(): JsonResponse
    {
        $categories = $this->getCategoriesTree();

        $flatList = ProductCategory::query()
            ->select(['id', 'name', 'parent_id', 'status', 'order'])
            ->orderBy('order')
            ->orderBy('name')
            ->get();

        return response()->json([
            'error' => false,
            'data' => [
                'tree' => $categories,
                'flat' => $flatList,
                'total' => count($flatList),
            ],
        ]);
    }

    public function storeCategory(Request $request): JsonResponse
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'parent_id' => 'nullable|integer',
            'status' => 'nullable|string',
            'order' => 'nullable|integer',
            'icon' => 'nullable|string',
            'image' => 'nullable|string',
            'description' => 'nullable|string',
        ]);

        $parentId = (int) $request->input('parent_id', 0);
        $name = trim($request->input('name'));
        $slug = Str::slug($name);

        $category = new ProductCategory();
        $category->name = $name;
        $category->parent_id = $parentId > 0 ? $parentId : 0;
        $category->status = $request->input('status', 'published');
        $category->order = (int) $request->input('order', 0);
        $category->description = $request->input('description', '');
        if ($request->filled('icon')) {
            $category->icon = $request->input('icon');
        }
        if ($request->filled('image')) {
            $category->image = $request->input('image');
        }
        $category->save();

        // Lưu slug
        $this->saveSlugForModel($category, $slug);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.category_created_success'),
            'data' => $category,
        ]);
    }

    public function updateCategory(int $id, Request $request): JsonResponse
    {
        $category = ProductCategory::query()->findOrFail($id);

        $request->validate([
            'name' => 'required|string|max:255',
            'parent_id' => 'nullable|integer',
            'status' => 'nullable|string',
            'order' => 'nullable|integer',
            'icon' => 'nullable|string',
            'image' => 'nullable|string',
            'description' => 'nullable|string',
        ]);

        $parentId = (int) $request->input('parent_id', 0);
        if ($parentId === $id) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.category_cannot_parent_self')], 422);
        }

        $category->name = trim($request->input('name'));
        $category->parent_id = $parentId > 0 ? $parentId : 0;
        $category->status = $request->input('status', $category->status);
        $category->order = (int) $request->input('order', $category->order);
        $category->description = $request->input('description', $category->description);

        if ($request->has('icon')) {
            $category->icon = $request->input('icon');
        }
        if ($request->has('image')) {
            $category->image = $request->input('image');
        }
        $category->save();

        if ($request->filled('slug')) {
            $this->saveSlugForModel($category, Str::slug($request->input('slug')));
        }

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.category_updated_success'),
            'data' => $category,
        ]);
    }

    public function deleteCategory(int $id): JsonResponse
    {
        $category = ProductCategory::query()->findOrFail($id);

        // Chuyển danh mục con về cha cấp trên
        ProductCategory::query()->where('parent_id', $id)->update(['parent_id' => $category->parent_id]);

        $category->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.category_deleted_success'),
        ]);
    }

    protected function getCategoriesTree(): array
    {
        $categories = ProductCategory::query()
            ->withCount('products')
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
                'status' => (string) $cat->status,
                'order' => (int) $cat->order,
                'icon' => $cat->icon,
                'image' => $cat->image,
                'description' => $cat->description,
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

        return $tree;
    }

    // =========================================================================
    // 2. THUỘC TÍNH & BIẾN THỂ (PRODUCT ATTRIBUTES & VARIATIONS)
    // =========================================================================

    public function attributesData(): JsonResponse
    {
        $sets = ProductAttributeSet::query()
            ->with(['attributes' => function ($q) {
                $q->orderBy('order')->orderBy('title');
            }])
            ->orderBy('order')
            ->orderBy('title')
            ->get();

        return response()->json([
            'error' => false,
            'data' => [
                'attribute_sets' => $sets,
                'total' => $sets->count(),
            ],
        ]);
    }

    public function storeAttributeSet(Request $request): JsonResponse
    {
        $request->validate([
            'title' => 'required|string|max:255',
            'display_layout' => 'nullable|string',
            'is_searchable' => 'nullable|boolean',
            'is_comparable' => 'nullable|boolean',
            'is_use_in_product_listing' => 'nullable|boolean',
            'order' => 'nullable|integer',
            'status' => 'nullable|string',
        ]);

        $title = trim($request->input('title'));
        $slug = Str::slug($title);

        $set = new ProductAttributeSet();
        $set->title = $title;
        $set->slug = $slug;
        $set->display_layout = $request->input('display_layout', 'visual');
        $set->is_searchable = (bool) $request->input('is_searchable', true);
        $set->is_comparable = (bool) $request->input('is_comparable', true);
        $set->is_use_in_product_listing = (bool) $request->input('is_use_in_product_listing', true);
        $set->order = (int) $request->input('order', 0);
        $set->status = $request->input('status', 'published');
        $set->save();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.attribute_set_created_success'),
            'data' => $set,
        ]);
    }

    public function updateAttributeSet(int $id, Request $request): JsonResponse
    {
        $set = ProductAttributeSet::query()->findOrFail($id);

        $request->validate([
            'title' => 'required|string|max:255',
            'display_layout' => 'nullable|string',
            'is_searchable' => 'nullable|boolean',
            'is_comparable' => 'nullable|boolean',
            'is_use_in_product_listing' => 'nullable|boolean',
            'order' => 'nullable|integer',
            'status' => 'nullable|string',
        ]);

        $set->title = trim($request->input('title'));
        if ($request->filled('slug')) {
            $set->slug = Str::slug($request->input('slug'));
        }
        $set->display_layout = $request->input('display_layout', $set->display_layout);
        $set->is_searchable = (bool) $request->input('is_searchable', $set->is_searchable);
        $set->is_comparable = (bool) $request->input('is_comparable', $set->is_comparable);
        $set->is_use_in_product_listing = (bool) $request->input('is_use_in_product_listing', $set->is_use_in_product_listing);
        $set->order = (int) $request->input('order', $set->order);
        $set->status = $request->input('status', $set->status);
        $set->save();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.attribute_set_updated_success'),
            'data' => $set,
        ]);
    }

    public function deleteAttributeSet(int $id): JsonResponse
    {
        $set = ProductAttributeSet::query()->findOrFail($id);
        ProductAttribute::query()->where('attribute_set_id', $id)->delete();
        $set->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.attribute_set_deleted_success'),
        ]);
    }

    public function storeAttributeValue(Request $request): JsonResponse
    {
        $request->validate([
            'attribute_set_id' => 'required|integer|exists:ec_product_attribute_sets,id',
            'title' => 'required|string|max:255',
            'color' => 'nullable|string|max:50',
            'image' => 'nullable|string',
            'order' => 'nullable|integer',
        ]);

        $title = trim($request->input('title'));
        $slug = Str::slug($title);

        $attr = new ProductAttribute();
        $attr->attribute_set_id = (int) $request->input('attribute_set_id');
        $attr->title = $title;
        $attr->slug = $slug;
        $attr->color = $request->input('color');
        $attr->image = $request->input('image');
        $attr->order = (int) $request->input('order', 0);
        $attr->status = 'published';
        $attr->save();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.attribute_value_added_success'),
            'data' => $attr,
        ]);
    }

    public function deleteAttributeValue(int $id): JsonResponse
    {
        $attr = ProductAttribute::query()->findOrFail($id);
        $attr->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.attribute_value_deleted_success'),
        ]);
    }

    // =========================================================================
    // 3. QUẢN LÝ KHUYẾN MÃI, MÃ GIẢM GIÁ & FLASH SALE
    // =========================================================================

    public function promotionsData(): JsonResponse
    {
        $discounts = Discount::query()
            ->orderByDesc('id')
            ->get();

        $flashSales = FlashSale::query()
            ->withCount('products')
            ->orderByDesc('id')
            ->get();

        return response()->json([
            'error' => false,
            'data' => [
                'discounts' => $discounts,
                'flash_sales' => $flashSales,
                'total_discounts' => $discounts->count(),
                'total_flash_sales' => $flashSales->count(),
            ],
        ]);
    }

    public function storeDiscount(Request $request): JsonResponse
    {
        $request->validate([
            'title' => 'required|string|max:255',
            'code' => 'required|string|max:50|unique:ec_discounts,code',
            'type_option' => 'required|string|in:percentage,amount',
            'value' => 'required|numeric|min:0',
            'quantity' => 'nullable|integer|min:1',
            'min_order_price' => 'nullable|numeric|min:0',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date|after_or_equal:start_date',
        ]);

        $discount = new Discount();
        $discount->title = trim($request->input('title'));
        $discount->code = strtoupper(trim($request->input('code')));
        $discount->type = 'coupon';
        $discount->type_option = $request->input('type_option');
        $discount->value = (float) $request->input('value');
        $discount->quantity = $request->filled('quantity') ? (int) $request->input('quantity') : null;
        $discount->min_order_price = $request->filled('min_order_price') ? (float) $request->input('min_order_price') : null;
        $discount->start_date = $request->input('start_date', now());
        $discount->end_date = $request->input('end_date');
        $discount->save();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.coupon_created_success'),
            'data' => $discount,
        ]);
    }

    public function deleteDiscount(int $id): JsonResponse
    {
        $discount = Discount::query()->findOrFail($id);
        $discount->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.coupon_deleted_success'),
        ]);
    }

    // =========================================================================
    // 4. QUẢN LÝ SẢN PHẨM MER (PRODUCTS HUB)
    // =========================================================================

    public function productsData(Request $request): JsonResponse
    {
        $perPage = max(10, min((int) $request->input('per_page', 20), 100));
        $keyword = trim((string) $request->input('keyword', ''));
        $categoryId = (int) $request->input('category_id', 0);
        $stockStatus = trim((string) $request->input('stock_status', ''));

        $query = Product::query()
            ->where('is_variation', 0)
            ->with(['categories:id,name', 'brand:id,name'])
            ->withCount('variations');

        if ($keyword !== '') {
            $query->where(function ($q) use ($keyword) {
                $q->where('name', 'LIKE', "%{$keyword}%")
                    ->orWhere('sku', 'LIKE', "%{$keyword}%");
            });
        }

        if ($categoryId > 0) {
            $query->whereHas('categories', function ($q) use ($categoryId) {
                $q->where('ec_product_categories.id', $categoryId);
            });
        }

        if ($stockStatus === 'in_stock') {
            $query->where(function ($q) {
                $q->where('with_storehouse_management', 0)
                    ->orWhere('quantity', '>', 0);
            });
        } elseif ($stockStatus === 'out_of_stock') {
            $query->where('with_storehouse_management', 1)->where('quantity', '<=', 0);
        }

        $products = $query->orderByDesc('id')->paginate($perPage);

        $categories = ProductCategory::query()->select(['id', 'name'])->orderBy('name')->get();

        return response()->json([
            'error' => false,
            'data' => [
                'products' => $products,
                'categories' => $categories,
            ],
        ]);
    }

    public function quickUpdateProduct(int $id, Request $request): JsonResponse
    {
        $product = Product::query()->where('is_variation', 0)->findOrFail($id);

        $request->validate([
            'price' => 'nullable|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0',
            'quantity' => 'nullable|integer|min:0',
            'status' => 'nullable|string',
            'sku' => 'nullable|string|max:100',
        ]);

        if ($request->has('price')) {
            $product->price = (float) $request->input('price');
        }
        if ($request->has('sale_price')) {
            $salePrice = $request->input('sale_price');
            $product->sale_price = ($salePrice !== null && $salePrice !== '') ? (float) $salePrice : null;
        }
        if ($request->has('quantity')) {
            $product->quantity = (int) $request->input('quantity');
            $product->with_storehouse_management = 1;
        }
        if ($request->has('status')) {
            $product->status = $request->input('status');
        }
        if ($request->has('sku')) {
            $product->sku = trim((string) $request->input('sku'));
        }

        $product->save();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.product_quick_updated_success'),
            'data' => $product,
        ]);
    }

    // Helper: lưu Slug cho Model nếu botble slug tồn tại
    protected function saveSlugForModel($model, string $slug): void
    {
        try {
            $referenceType = get_class($model);
            $referenceId = $model->id;

            Slug::query()->updateOrCreate(
                [
                    'reference_type' => $referenceType,
                    'reference_id' => $referenceId,
                ],
                [
                    'key' => $slug,
                    'prefix' => SlugHelper::getPrefix($referenceType),
                ]
            );
        } catch (\Throwable $e) {
            // bỏ qua nếu bảng slug không tương thích
        }
    }
}
