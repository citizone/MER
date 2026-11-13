<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Blog\Models\Post;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\Product;
use Botble\Mer\Services\MerSeoService;
use Botble\Mer\Services\MerTrackingService;
use Botble\Slug\Models\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class MerTrackingApiController extends Controller
{
    /**
     * GET /api/v2/seo/entities hoặc GET /admin/mer/seo-tracking/data
     * Lấy dữ liệu chuẩn hóa định danh và SEO phục vụ Giao diện Plugin MER
     */
    public function getEntitiesData(Request $request): JsonResponse
    {
        $type = $request->input('type', 'all');
        $keyword = trim((string) $request->input('keyword', ''));
        $filterStatus = $request->input('filter', 'all');
        $page = (int) $request->input('page', 1);
        $perPage = (int) $request->input('per_page', 15);

        $stats = MerSeoService::getSummaryStats();

        $productsData = null;
        $postsData = null;
        $ordersData = null;

        // 1. Products
        if (in_array($type, ['all', 'product']) && class_exists(Product::class)) {
            $prodQuery = Product::query()->where('is_variation', 0);
            if ($keyword !== '') {
                $prodQuery->where(function ($q) use ($keyword) {
                    $q->where('name', 'LIKE', "%{$keyword}%")
                        ->orWhere('sku', 'LIKE', "%{$keyword}%")
                        ->orWhere('uuid', 'LIKE', "%{$keyword}%")
                        ->orWhere('slug', 'LIKE', "%{$keyword}%");
                });
            }

            if ($filterStatus === 'missing_uuid') {
                $prodQuery->where(function ($q) {
                    $q->whereNull('uuid')->orWhere('uuid', '');
                });
            } elseif ($filterStatus === 'missing_slug') {
                $prodQuery->where(function ($q) {
                    $q->whereNull('slug')->orWhere('slug', '');
                });
            }

            $prodPaginator = $prodQuery->orderByDesc('id')->paginate($type === 'all' ? 10 : $perPage, ['*'], 'product_page', $page);
            $prodItems = collect($prodPaginator->items())->map(function ($p) {
                $seo = MerSeoService::getSeoMetadata($p);
                return [
                    'id' => $p->id,
                    'uuid' => $p->uuid,
                    'name' => $p->name,
                    'sku' => $p->sku,
                    'slug' => MerSeoService::resolveSlug($p),
                    'price' => $p->price,
                    'image' => $p->image,
                    'status' => $p->status,
                    'seo' => [
                        'title' => $seo['seo_title'],
                        'title_len' => $seo['seo_title_length'],
                        'title_status' => $seo['seo_title_status'],
                        'desc' => $seo['seo_description'],
                        'desc_len' => $seo['seo_description_length'],
                        'desc_status' => $seo['seo_description_status'],
                        'canonical_url' => $seo['canonical_url'],
                        'robots' => $seo['robots'],
                    ],
                ];
            });

            $productsData = [
                'data' => $prodItems,
                'total' => $prodPaginator->total(),
                'current_page' => $prodPaginator->currentPage(),
                'last_page' => $prodPaginator->lastPage(),
            ];
        }

        // 2. Posts
        if (in_array($type, ['all', 'post']) && class_exists(Post::class)) {
            $postQuery = Post::query();
            if ($keyword !== '') {
                $postQuery->where(function ($q) use ($keyword) {
                    $q->where('name', 'LIKE', "%{$keyword}%")
                        ->orWhere('uuid', 'LIKE', "%{$keyword}%")
                        ->orWhere('slug', 'LIKE', "%{$keyword}%");
                });
            }

            if ($filterStatus === 'missing_uuid') {
                $postQuery->where(function ($q) {
                    $q->whereNull('uuid')->orWhere('uuid', '');
                });
            } elseif ($filterStatus === 'missing_slug') {
                $postQuery->where(function ($q) {
                    $q->whereNull('slug')->orWhere('slug', '');
                });
            }

            $postPaginator = $postQuery->orderByDesc('id')->paginate($type === 'all' ? 10 : $perPage, ['*'], 'post_page', $page);
            $postItems = collect($postPaginator->items())->map(function ($p) {
                $seo = MerSeoService::getSeoMetadata($p);
                return [
                    'id' => $p->id,
                    'uuid' => $p->uuid,
                    'name' => $p->name,
                    'slug' => MerSeoService::resolveSlug($p),
                    'image' => $p->image,
                    'status' => $p->status,
                    'seo' => [
                        'title' => $seo['seo_title'],
                        'title_len' => $seo['seo_title_length'],
                        'title_status' => $seo['seo_title_status'],
                        'desc' => $seo['seo_description'],
                        'desc_len' => $seo['seo_description_length'],
                        'desc_status' => $seo['seo_description_status'],
                        'canonical_url' => $seo['canonical_url'],
                        'robots' => $seo['robots'],
                    ],
                ];
            });

            $postsData = [
                'data' => $postItems,
                'total' => $postPaginator->total(),
                'current_page' => $postPaginator->currentPage(),
                'last_page' => $postPaginator->lastPage(),
            ];
        }

        // 3. Orders (chống lộ số lượng đơn hàng qua UUID/Reference ID)
        if (in_array($type, ['all', 'order']) && class_exists(Order::class)) {
            $orderQuery = Order::query();
            if ($keyword !== '') {
                $orderQuery->where(function ($q) use ($keyword) {
                    $q->where('code', 'LIKE', "%{$keyword}%")
                        ->orWhere('uuid', 'LIKE', "%{$keyword}%");
                });
            }

            if ($filterStatus === 'missing_uuid') {
                $orderQuery->where(function ($q) {
                    $q->whereNull('uuid')->orWhere('uuid', '');
                });
            }

            $orderPaginator = $orderQuery->orderByDesc('id')->paginate($type === 'all' ? 10 : $perPage, ['*'], 'order_page', $page);
            $orderItems = collect($orderPaginator->items())->map(function ($o) {
                return [
                    'id' => $o->id,
                    'uuid' => $o->uuid,
                    'code' => $o->code,
                    'amount' => (float) ($o->amount ?? 0),
                    'status' => (string) ($o->status ?? 'pending'),
                    'created_at' => (string) ($o->created_at ? $o->created_at->format('d/m/Y H:i') : ''),
                ];
            });

            $ordersData = [
                'data' => $orderItems,
                'total' => $orderPaginator->total(),
                'current_page' => $orderPaginator->currentPage(),
                'last_page' => $orderPaginator->lastPage(),
            ];
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'stats' => $stats,
                'products' => $productsData,
                'posts' => $postsData,
                'orders' => $ordersData,
                'tracking' => MerTrackingService::getSettings(),
            ],
        ]);
    }

    /**
     * POST /api/v2/seo/standardize-all
     * Chạy tự động chuẩn hóa toàn bộ Sản phẩm, Bài viết và Đơn hàng
     */
    public function standardizeAll(Request $request): JsonResponse
    {
        $force = (bool) $request->input('force', false);
        $result = MerSeoService::standardizeAll($force);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.seo_standardized_success'),
            'stats' => $result,
            'summary' => MerSeoService::getSummaryStats(),
        ]);
    }

    /**
     * GET /api/v2/tracking/settings
     * Lấy cấu hình Tracking Pixels công khai cho Frontend / Web App
     */
    public function getSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => MerTrackingService::getPublicSettings(),
        ]);
    }

    /**
     * GET /api/v2/tracking/admin-settings
     * Lấy cấu hình đầy đủ cho trang Admin Settings
     */
    public function getAdminSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => MerTrackingService::getSettings(),
        ]);
    }

    /**
     * POST /api/v2/tracking/settings
     * Cập nhật thông tin Tracking Pixels (GA4, GTM, FB Pixel, FB CAPI)
     */
    public function updateSettings(Request $request): JsonResponse
    {
        $request->validate([
            'ga4_id' => 'nullable|string|max:50',
            'gtm_id' => 'nullable|string|max:50',
            'fb_pixel_id' => 'nullable|string|max:50',
            'fb_capi_token' => 'nullable|string',
            'fb_capi_test_code' => 'nullable|string|max:100',
            'enabled' => 'nullable|boolean',
        ]);

        MerTrackingService::updateSettings($request->all());

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.tracking_pixels_updated_success'),
            'data' => MerTrackingService::getSettings(),
        ]);
    }

    /**
     * POST /api/v2/tracking/facebook/capi
     * Bắn sự kiện chuyển đổi qua Facebook Server-Side Conversion API
     */
    public function sendFacebookCapi(Request $request): JsonResponse
    {
        $request->validate([
            'event_name' => 'required|string|in:PageView,ViewContent,AddToCart,InitiateCheckout,Purchase,Contact',
            'custom_data' => 'nullable|array',
            'user_data' => 'nullable|array',
        ]);

        $eventName = $request->input('event_name');
        $customData = (array) $request->input('custom_data', []);
        $userData = (array) $request->input('user_data', []);

        $result = MerTrackingService::sendFacebookCapiEvent($eventName, $customData, $userData);

        return response()->json([
            'status' => $result['success'] ? 'success' : 'error',
            'data' => $result,
        ], $result['success'] ? 200 : 400);
    }

    /**
     * GET /api/v2/analytics/overview
     * Thống kê lượng truy cập đầy đủ (giống Google Analytics) cho Admin Dashboard
     */
    public function getAnalyticsOverview(Request $request): JsonResponse
    {
        $days = max(1, min((int) $request->input('days', 30), 365));

        return response()->json([
            'status' => 'success',
            'data' => MerTrackingService::getVisitorStats($days),
        ]);
    }

    /**
     * GET /api/v2/seo/inspect
     * Kiểm tra và phân tích chuẩn hóa SEO, OpenGraph và Schema Rich Snippets của Sản phẩm / Bài viết
     */
    public function inspectSeo(Request $request): JsonResponse
    {
        $request->validate([
            'type' => 'required|string|in:product,post',
            'id' => 'required',
        ]);

        $type = $request->input('type');
        $id = $request->input('id');

        $model = $this->resolveEntity($type, $id);

        if (! $model) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.entity_not_found', ['type' => $type, 'id' => $id]),
            ], 404);
        }

        $seo = MerSeoService::getSeoMetadata($model);

        return response()->json([
            'status' => 'success',
            'entity' => [
                'id' => $model->id,
                'uuid' => $model->uuid ?? null,
                'name' => $model->name ?? $model->title ?? '',
                'slug' => MerSeoService::resolveSlug($model),
                'type' => $type,
            ],
            'seo' => $seo,
            'html_tags' => MerSeoService::renderHtmlTags($model),
        ]);
    }

    /**
     * POST /api/v2/seo/update
     * Cập nhật Meta Box SEO chuẩn hóa cho Sản phẩm / Bài viết
     */
    public function updateSeo(Request $request): JsonResponse
    {
        $request->validate([
            'type' => 'required|string|in:product,post',
            'id' => 'required',
            'seo_title' => 'nullable|string|max:255',
            'seo_description' => 'nullable|string|max:500',
            'canonical_url' => 'nullable|url:http,https|max:500',
            'robots' => ['nullable', \Illuminate\Validation\Rule::in(['index, follow', 'noindex, nofollow'])],
            'seo_image' => 'nullable|string|max:500',
            'seo_keywords' => 'nullable|string|max:500',
        ]);

        $type = $request->input('type');
        $id = $request->input('id');

        $model = $this->resolveEntity($type, $id);

        if (! $model) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.entity_not_found', ['type' => $type, 'id' => $id]),
            ], 404);
        }

        MerSeoService::saveSeoMetadata($model, $request->only([
            'seo_title',
            'seo_description',
            'canonical_url',
            'robots',
            'seo_image',
            'seo_keywords',
        ]));

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.meta_box_seo_updated_success'),
            'seo' => MerSeoService::getSeoMetadata($model),
        ]);
    }

    /**
     * Tra cứu thực thể theo ID số, UUID hoặc Slug
     */
    protected function resolveEntity(string $type, string|int $identifier)
    {
        $class = ($type === 'product') ? Product::class : Post::class;
        if (! class_exists($class)) {
            return null;
        }

        $query = $class::query();

        if (is_numeric($identifier)) {
            $model = (clone $query)->where('id', (int) $identifier)->first();
            if ($model) {
                return $model;
            }
        }

        if (Str::isUuid($identifier)) {
            $model = (clone $query)->where('uuid', (string) $identifier)->first();
            if ($model) {
                return $model;
            }
        }

        $model = (clone $query)->where('slug', $identifier)->first();
        if ($model) {
            return $model;
        }

        if (class_exists(Slug::class)) {
            $slugRow = Slug::query()
                ->where('key', $identifier)
                ->where('reference_type', $class)
                ->first();

            if ($slugRow) {
                return (clone $query)->where('id', $slugRow->reference_id)->first();
            }
        }

        return null;
    }
}
