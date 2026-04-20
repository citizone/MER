<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerFrontendPageResource;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

/**
     * @group MER
     * @subgroup Frontend Pages
 */
class MerFrontendPageApiController extends BaseApiController
{
    /**
     * List frontend page settings
     *
     * Trả về danh sách toàn bộ `pageKey` mà frontend có thể dùng.
     * Mỗi item đã gồm:
     * - `route_path`: route pattern của frontend
     * - `route_example_path`: route example để test nhanh
     * - `frontend_example_url`: link frontend đầy đủ
     * - `api_endpoints[*].url`: API pattern mà page này gọi
     * - `api_endpoints[*].example_url`: API example có thể gọi trực tiếp
     * - `api_examples[]`: danh sách nhanh các link API example
     *
     * Usage examples:
     * - `/api/v1/mer/frontend-pages?page=1&per_page=20`
     * - `/api/v1/mer/frontend-pages?group=content&page=1&per_page=10`
     * - `/api/v1/mer/frontend-pages?group=checkout&status=published`
     * - `/api/v1/mer/frontend-pages?q=blog`
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page (max 100). Example: 20
     * @queryParam group string Filter by page group. Example: catalog
     * @queryParam status string Filter by status. Example: published
     * @queryParam q string Search by page name or route path. Example: payment
     *
     * @response 200 {
     *   "success": true,
     *   "message": "Frontend pages retrieved successfully",
     *   "timestamp": "2026-03-24T12:05:00+07:00",
     *   "data": {
     *     "items": [
     *       {
     *         "page_key": "home",
     *         "name": "Home Page",
     *         "short_name": "Home",
     *         "description": "Trang điều phối chính cho frontend-public: hero, section sản phẩm, bài viết, contact và footer.",
     *         "group_key": "company",
     *         "group_name": "Brand & Company",
     *         "route_path": "/",
     *         "route_params": [],
     *         "route_example_path": "/",
     *         "frontend_url": "${APP_URL}/",
     *         "frontend_example_url": "${APP_URL}/",
     *         "status": "published",
     *         "api_endpoints": [
     *           {
     *             "method": "GET",
     *             "label": "Legacy home payload",
     *             "url": "${APP_URL}/api/v1/mer/home-data",
     *             "example_url": "${APP_URL}/api/v1/mer/home-data?sections=heroSection,featuredProductsSection,featuredPostsSection,contactSection,menuFooter"
     *           },
     *           {
     *             "method": "GET",
     *             "label": "Headless page config",
     *             "url": "${APP_URL}/api/v1/mer/frontend-pages/home",
     *             "example_url": "${APP_URL}/api/v1/mer/frontend-pages/home?with_schema=1"
     *           }
     *         ],
     *         "api_examples": [
     *           "${APP_URL}/api/v1/mer/home-data?sections=heroSection,featuredProductsSection,featuredPostsSection,contactSection,menuFooter",
     *           "${APP_URL}/api/v1/mer/frontend-pages/home?with_schema=1"
     *         ]
     *       },
     *       {
     *         "page_key": "blog-detail",
     *         "name": "Blog Detail",
     *         "short_name": "Blog Detail",
     *         "description": "Template trang chi tiết bài viết với bài liên quan, tag và khối chia sẻ.",
     *         "group_key": "content",
     *         "group_name": "Content",
     *         "route_path": "/blogs/{slug}",
     *         "route_params": ["slug"],
     *         "route_example_path": "/blogs/hoi-thao-thao-duoc",
     *         "frontend_url": "${APP_URL}/blogs/{slug}",
     *         "frontend_example_url": "${APP_URL}/blogs/hoi-thao-thao-duoc",
     *         "status": "published",
     *         "api_endpoints": [
     *           {
     *             "method": "GET",
     *             "label": "Content detail API",
     *             "url": "${APP_URL}/api/v1/mer/blogs",
     *             "example_url": "${APP_URL}/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc"
     *           },
     *           {
     *             "method": "GET",
     *             "label": "Related content API",
     *             "url": "${APP_URL}/api/v1/mer/blogs",
     *             "example_url": "${APP_URL}/api/v1/mer/blogs?category=event&related_to=blog_201&per_page=3"
     *           }
     *         ],
     *         "api_examples": [
     *           "${APP_URL}/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc",
     *           "${APP_URL}/api/v1/mer/blogs?category=event&related_to=blog_201&per_page=3"
     *         ]
     *       }
     *     ],
     *     "page": 1,
     *     "per_page": 20,
     *     "total": 21,
     *     "last_page": 2
     *   }
     * }
     */
    public function index(Request $request, FrontendPageSettingService $pageSettingService): JsonResponse
    {
        $paginator = $pageSettingService->paginatePages(
            page: max(1, (int) $request->input('page', 1)),
            perPage: $this->resolvePerPage($request),
            group: trim((string) $request->input('group', '')) ?: null,
            status: trim((string) $request->input('status', '')) ?: null,
            keyword: trim((string) $request->input('q', '')) ?: null
        );

        $items = MerFrontendPageResource::collection(collect($paginator->items()))->resolve();

        return $this->apiPaginatedResponse(
            $paginator,
            $items,
            'Frontend pages retrieved successfully'
        );
    }

    /**
     * Get frontend route map
     *
     * Trả về mapping chuẩn `pageKey -> frontend route -> API gọi`.
     * Dùng endpoint này để frontend biết chính xác mỗi page đang đọc API nào,
     * route nào cần param gì, và link example nào có thể gọi/test trực tiếp.
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page (max 100). Example: 20
     * @queryParam group string Filter by page group. Example: content
     * @queryParam status string Filter by status. Example: published
     * @queryParam q string Search by page key, route path or name. Example: blog
     *
     * @response 200 {
     *   "success": true,
     *   "message": "Frontend route map retrieved successfully",
     *   "timestamp": "2026-03-24T12:00:00+07:00",
     *   "data": {
     *     "items": [
     *       {
     *         "page_key": "blog-detail",
     *         "name": "Blog Detail",
     *         "group_key": "content",
     *         "group_name": "Content",
     *         "status": "published",
     *         "route_path": "/blogs/{slug}",
     *         "route_params": ["slug"],
     *         "route_example_path": "/blogs/hoi-thao-thao-duoc",
     *         "frontend_url": "${APP_URL}/blogs/{slug}",
     *         "frontend_example_url": "${APP_URL}/blogs/hoi-thao-thao-duoc",
     *         "api_endpoints": [
     *           {
     *             "method": "GET",
     *             "label": "Content detail API",
     *             "url": "${APP_URL}/api/v1/mer/blogs",
     *             "example_url": "${APP_URL}/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc"
     *           }
     *         ],
     *         "api_examples": [
     *           "${APP_URL}/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc"
     *         ]
     *       }
     *     ],
     *     "page": 1,
     *     "per_page": 20,
     *     "total": 21,
     *     "last_page": 2
     *   }
     * }
     */
    public function routeMap(Request $request, FrontendPageSettingService $pageSettingService): JsonResponse
    {
        $paginator = $pageSettingService->paginatePages(
            page: max(1, (int) $request->input('page', 1)),
            perPage: $this->resolvePerPage($request),
            group: trim((string) $request->input('group', '')) ?: null,
            status: trim((string) $request->input('status', '')) ?: null,
            keyword: trim((string) $request->input('q', '')) ?: null
        );

        $items = collect($paginator->items())
            ->map(fn (array $page): array => $pageSettingService->formatRouteMapItem($page))
            ->values();

        $resourceItems = MerFrontendPageResource::collection($items)->resolve();

        return $this->apiPaginatedResponse(
            $paginator,
            $resourceItems,
            'Frontend route map retrieved successfully'
        );
    }

    /**
     * Get frontend page config
     *
     * Dùng cho frontend headless lấy cấu hình theo từng `pageKey`.
     * Các key thường dùng: `home`, `contact`, `affiliate`, `event`, `health`, `blog-detail`,
     * `category`, `category-grid`, `product-detail`, `login`, `signup`, `forgot-password`,
     * `cart`, `cart-processing`, `cart-summary`, `choose-day`, `payment`, `payment-qr`,
     * `processing`, `payment-success`, `payment-failed`.
     *
     * Frontend có thể đọc thêm các link API thực tế tại:
     * - `data.api_endpoints[*].url`: URL pattern của API
     * - `data.api_endpoints[*].example_url`: URL example có thể gọi trực tiếp
     * - `data.api_examples[]`: danh sách nhanh các link example
     * - `data.route_path`: frontend route pattern theo pageKey
     * - `data.route_example_path`: frontend route example có thể map trực tiếp
     * - `data.frontend_example_url`: frontend URL example đầy đủ
     *
     * Usage examples:
     * - `/api/v1/mer/frontend-pages/home?with_schema=1`
     * - `/api/v1/mer/frontend-pages/contact`
     * - `/api/v1/mer/frontend-pages/event`
     * - `/api/v1/mer/frontend-pages/product-detail`
     * - `/api/v1/mer/frontend-pages/payment`
     *
     * @urlParam pageKey string required Page key. Example: home
     * @queryParam with_schema boolean Include admin schema/tabs. Example: true
     */
    public function show(string $pageKey, Request $request, FrontendPageSettingService $pageSettingService): JsonResponse
    {
        try {
            $resolvedPageKey = $pageSettingService->resolvePageKey($pageKey);
            $payload = $pageSettingService->getPagePayload($resolvedPageKey, $request->boolean('with_schema'));
        } catch (ValidationException) {
            return $this->apiNotFoundResponse('Frontend page not found');
        }

        $resource = new MerFrontendPageResource($payload);

        return $this->apiSuccessResponse(
            $this->withSingletonPagination($resource->resolve()),
            'Frontend page retrieved successfully'
        );
    }

    /**
     * Update frontend page config
     *
     * @urlParam pageKey string required Page key. Example: home
     */
    public function update(
        Request $request,
        string $pageKey,
        FrontendPageSettingService $pageSettingService
    ): JsonResponse {
        try {
            $resolvedPageKey = $pageSettingService->resolvePageKey($pageKey);
            $rules = $pageSettingService->buildValidationRules($resolvedPageKey);
        } catch (ValidationException $exception) {
            return $this->apiNotFoundResponse('Frontend page not found');
        }

        $validated = $request->validate($rules);
        $page = $pageSettingService->updatePageFromPayload($resolvedPageKey, $validated, $request->all(), auth()->id());

        $this->syncLegacySettings($resolvedPageKey, $page->config ?? []);

        $resource = new MerFrontendPageResource(
            $pageSettingService->getPagePayload($resolvedPageKey, $request->boolean('with_schema'))
        );

        return $this->apiSuccessResponse(
            $this->withSingletonPagination($resource->resolve()),
            'Frontend page updated successfully'
        );
    }

    protected function withSingletonPagination(array $payload): array
    {
        return array_merge([
            'page' => 1,
            'per_page' => 1,
            'total' => 1,
            'last_page' => 1,
        ], $payload);
    }

    protected function syncLegacySettings(string $pageKey, array $config): void
    {
        if ($pageKey === 'home') {
            setting()->set([
                'mer_frontend_home_hero_title' => $config['hero_title'] ?? null,
                'mer_frontend_home_hero_subtitle' => $config['hero_subtitle'] ?? null,
                'mer_frontend_home_hero_description' => $config['hero_description'] ?? null,
                'mer_frontend_home_hero_background_image' => $config['hero_background_image'] ?? null,
                'mer_frontend_home_hero_button_label' => $config['hero_button_label'] ?? null,
                'mer_frontend_home_hero_button_url' => $config['hero_button_url'] ?? null,
                'mer_frontend_home_experts_title' => $config['experts_title'] ?? null,
                'mer_frontend_home_experts_subtitle' => $config['experts_subtitle'] ?? null,
                'mer_frontend_home_experts_description' => $config['experts_description'] ?? null,
                'mer_frontend_home_more_expert_title' => $config['more_expert_title'] ?? null,
                'mer_frontend_home_more_expert_description' => $config['more_expert_description'] ?? null,
                'mer_frontend_home_forest_title' => $config['forest_title'] ?? null,
                'mer_frontend_home_forest_description' => $config['forest_description'] ?? null,
                'mer_frontend_home_forest_button_label' => $config['forest_button_label'] ?? null,
                'mer_frontend_home_forest_button_url' => $config['forest_button_url'] ?? null,
                'mer_frontend_home_contact_title' => $config['contact_title'] ?? null,
                'mer_frontend_home_contact_email' => $config['contact_email'] ?? null,
                'mer_frontend_home_contact_phone' => $config['contact_phone'] ?? null,
                'mer_frontend_home_contact_address' => $config['contact_address'] ?? null,
                'mer_frontend_home_contact_map_latitude' => $config['contact_map_latitude'] ?? null,
                'mer_frontend_home_contact_map_longitude' => $config['contact_map_longitude'] ?? null,
                'mer_frontend_home_footer_title' => $config['footer_title'] ?? null,
                'mer_frontend_home_footer_address' => $config['footer_address'] ?? null,
                'mer_frontend_home_footer_phone' => $config['footer_phone'] ?? null,
                'mer_frontend_home_footer_email' => $config['footer_email'] ?? null,
                'mer_frontend_home_footer_tax_code' => $config['footer_tax_code'] ?? null,
                'mer_frontend_home_footer_business_hours' => $config['footer_business_hours'] ?? null,
                'mer_frontend_home_footer_place_register' => $config['footer_place_register'] ?? null,
                'mer_frontend_home_data_cache_ttl' => $config['cache_ttl'] ?? 300,
                'mer_frontend_home_data_cache_version' => now()->format('U.u'),
            ])->save();

            return;
        }

        if ($pageKey !== 'contact') {
            return;
        }

        setting()->set([
            'mer_frontend_contact_page_title' => $config['page_title'] ?? null,
            'mer_frontend_contact_page_address' => $config['address'] ?? null,
            'mer_frontend_contact_page_email' => $config['email'] ?? null,
            'mer_frontend_contact_page_phone' => $config['phone'] ?? null,
            'mer_frontend_contact_page_map_latitude' => $config['map_latitude'] ?? null,
            'mer_frontend_contact_page_map_longitude' => $config['map_longitude'] ?? null,
            'mer_frontend_contact_page_map_embed_url' => $config['map_embed_url'] ?? null,
            'mer_frontend_home_contact_title' => $config['page_title'] ?? null,
            'mer_frontend_home_contact_address' => $config['address'] ?? null,
            'mer_frontend_home_contact_email' => $config['email'] ?? null,
            'mer_frontend_home_contact_phone' => $config['phone'] ?? null,
            'mer_frontend_home_contact_map_latitude' => $config['map_latitude'] ?? null,
            'mer_frontend_home_contact_map_longitude' => $config['map_longitude'] ?? null,
            'mer_frontend_home_data_cache_version' => now()->format('U.u'),
        ])->save();
    }
}
