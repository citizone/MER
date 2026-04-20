<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Services\Frontend\HomeDataService;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;

class MerHomeDataApiController extends BaseApiController
{
    public function __construct(protected HomeDataService $homeDataService)
    {
    }

    /**
     * Get home page data
     *
     * Trả về toàn bộ dữ liệu cần thiết cho trang home frontend với đầy đủ 9 section
     * và meta phân trang đồng nhất để frontend dùng chung contract.
     *
     * @group MER
     * @subgroup Home
     * @operationId getHomeData
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     * @queryParam sections string optional Danh sách section cách nhau bởi dấu phẩy. Example: heroSection,featuredProductsSection,menuFooter
     * @queryParam refresh boolean optional Xóa cache trước khi trả dữ liệu mới nhất. Example: true
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Lấy dữ liệu trang chủ thành công!",
     *   "timestamp": "2026-03-24T10:10:00+07:00",
     *   "data": {
     *     "page": 1,
     *     "per_page": 1,
     *     "total": 1,
     *     "last_page": 1,
     *     "menuHeader": [{"title": "Trang chủ", "href": "/"}],
     *     "heroSection": {
     *       "title": "MER BIO",
     *       "subtitle": "Hợp Chất Tự Nhiên - Chăm Sóc Sức Khỏe Chủ Động",
     *       "description": "Mua sắm ngay hôm nay và nhận ưu đãi đặc biệt",
     *       "backgroundImage": "/images/hero/hero-banner.jpg",
     *       "button": {"label": "Mua ngay", "url": "/products"}
     *     },
     *     "featuredProductsSection": {
     *       "title": "Sản phẩm nổi bật",
     *       "count": 3,
     *       "position": "middle",
     *       "items": [{"id": 4, "name": "Viên uống Collagen Plus 60 viên", "slug": "vien-uong-collagen-plus-60-vien"}],
     *       "page": 1,
     *       "per_page": 1,
     *       "total": 1,
     *       "last_page": 1
     *     },
     *     "featuredPostsSection": {
     *       "title": "Bài viết nổi bật",
     *       "count": 2,
     *       "group": "all",
     *       "position": "bottom",
     *       "items": [{"id": 1, "title": "Hội thảo thảo dược", "slug": "hoi-thao-thao-duoc", "category": "event"}],
     *       "page": 1,
     *       "per_page": 1,
     *       "total": 1,
     *       "last_page": 1
     *     },
     *     "expertsSection": {
     *       "title": "Sứ mệnh và giá trị cốt lõi",
     *       "subtitle": "Đồng hành cùng cộng đồng, Alba Bio luôn theo đuổi ba giá trị cốt lõi",
     *       "description": "Giá trị đầu tiên mà chúng tôi đề cao là sự An toàn"
     *     },
     *     "moreExpertSection": {
     *       "title": "Được nghiên cứu bởi chuyên gia",
     *       "description": "Mỗi sản phẩm đều được nghiên cứu - thử nghiệm bởi các Giáo sư, Tiến sĩ"
     *     },
     *     "contactSection": {
     *       "title": "Liên hệ với chúng tôi",
     *       "email": "support@example.com",
     *       "phone": "0945673399",
     *       "address": "Hà Nội, Việt Nam",
     *       "map": {"latitude": 10.772024, "longitude": 106.698004}
     *     },
     *     "forestSection": {
     *       "title": "Vườn thảo dược",
     *       "description": "Discover breathtaking forests...",
     *       "button": {"label": "Thăm vườn", "url": "/explore"}
     *     },
     *     "menuFooter": {
     *       "title": "CÔNG TY CỔ PHẦN ỨNG DỤNG KHOA HỌC VÀ CÔNG NGHỆ HÓA SINH ALBA BIO",
     *       "address": "Hà Nội, Việt Nam",
     *       "phone": "0945673399",
     *       "email": "support@example.com",
     *       "taxCode": "0110269973",
     *       "businessHours": "Giấy chứng nhận đăng ký kinh doanh số: 0110269973",
     *       "placeRegister": "Phòng Đăng ký kinh doanh, sở Kế hoạch & Đầu tư thành phố Hà Nội"
     *     }
     *   }
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $sections = $this->parseSections($request->input('sections'));

        $data = $this->homeDataService->getHomeData($request->boolean('refresh'));

        if ($sections) {
            $data = $this->homeDataService->filterSections($data, $sections);
        }

        return $this->legacySuccessResponse($data, 'Lấy dữ liệu trang chủ thành công!');
    }

    /**
     * Update home page data
     *
     * Cập nhật dữ liệu cho trang home frontend bằng setting keys của Mer.
     * Nếu muốn xem ngay dữ liệu mới có thể truyền thêm query `sections`.
     *
     * @group MER
     * @subgroup Home
     * @operationId updateHomeData
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @queryParam sections string optional Danh sách section cách nhau bởi dấu phẩy. Example: heroSection,menuFooter
     *
     * @bodyParam mer_company_name string optional Company name cho Mer. Example: MER BIO
     * @bodyParam mer_default_status string optional Trạng thái mặc định. Enum: published,draft,pending. Example: published
     * @bodyParam mer_notes string optional Ghi chú nội bộ. Example: Home API content managed by Mer.
     * @bodyParam mer_frontend_home_data_cache_ttl integer optional TTL cache tính bằng giây (30-86400). Example: 300
     *
     * @bodyParam mer_frontend_home_hero_title string optional Hero title. Example: MER BIO
     * @bodyParam mer_frontend_home_hero_subtitle string optional Hero subtitle. Example: Hợp Chất Tự Nhiên
     * @bodyParam mer_frontend_home_hero_description string optional Hero description. Example: Mua sắm ngay hôm nay và nhận ưu đãi đặc biệt
     * @bodyParam mer_frontend_home_hero_background_image string optional Hero background image URL. Example: /images/hero/hero-banner.jpg
     * @bodyParam mer_frontend_home_hero_button_label string optional Hero button label. Example: Mua ngay
     * @bodyParam mer_frontend_home_hero_button_url string optional Hero button URL. Example: /products
     *
     * @bodyParam mer_frontend_home_featured_product_section_title string optional Tiêu đề section sản phẩm nổi bật. Example: Sản phẩm nổi bật
     * @bodyParam mer_frontend_home_featured_product_ids array optional Danh sách ID sản phẩm ghim tay. Example: [80,81,82]
     * @bodyParam mer_frontend_home_featured_product_ids.0 integer optional ID sản phẩm tồn tại trong bảng `mer_products`. Example: 80
     * @bodyParam mer_frontend_home_featured_product_count integer optional Số sản phẩm hiển thị ở section. Example: 6
     * @bodyParam mer_frontend_home_featured_product_category_id integer optional ID category fallback nếu không truyền danh sách ID thủ công. Example: 40
     * @bodyParam mer_frontend_home_featured_product_position string optional Vị trí hiển thị section. Enum: hero,top,middle,sidebar,bottom,footer. Example: middle
     *
     * @bodyParam mer_frontend_home_featured_post_section_title string optional Tiêu đề section bài viết nổi bật. Example: Bài viết nổi bật
     * @bodyParam mer_frontend_home_featured_post_ids array optional Danh sách ID bài viết ghim tay. Example: [1,2]
     * @bodyParam mer_frontend_home_featured_post_ids.0 integer optional ID bài viết tồn tại trong bảng `mer_blog_posts`. Example: 1
     * @bodyParam mer_frontend_home_featured_post_count integer optional Số bài viết hiển thị ở section. Example: 4
     * @bodyParam mer_frontend_home_featured_post_group string optional Nhóm bài viết tự động nếu không truyền danh sách ID thủ công. Enum: all,event,health,product,checkout. Example: event
     * @bodyParam mer_frontend_home_featured_post_position string optional Vị trí hiển thị section. Enum: hero,top,middle,sidebar,bottom,footer. Example: bottom
     *
     * @bodyParam mer_frontend_home_experts_title string optional Experts title. Example: Sứ mệnh và giá trị cốt lõi
     * @bodyParam mer_frontend_home_experts_subtitle string optional Experts subtitle. Example: Đồng hành cùng cộng đồng
     * @bodyParam mer_frontend_home_experts_description string optional Experts description. Example: Giá trị đầu tiên mà chúng tôi đề cao là sự An toàn
     *
     * @bodyParam mer_frontend_home_more_expert_title string optional More expert title. Example: Được nghiên cứu bởi chuyên gia
     * @bodyParam mer_frontend_home_more_expert_description string optional More expert description. Example: Mỗi sản phẩm đều được nghiên cứu - thử nghiệm
     *
     * @bodyParam mer_frontend_home_contact_title string optional Contact title. Example: Liên hệ với chúng tôi
     * @bodyParam mer_frontend_home_contact_email string optional Contact email. Example: support@example.com
     * @bodyParam mer_frontend_home_contact_phone string optional Contact phone. Example: 0945673399
     * @bodyParam mer_frontend_home_contact_address string optional Contact address. Example: Hà Nội, Việt Nam
     * @bodyParam mer_frontend_home_contact_map_latitude number optional Contact map latitude. Example: 10.772024
     * @bodyParam mer_frontend_home_contact_map_longitude number optional Contact map longitude. Example: 106.698004
     *
     * @bodyParam mer_frontend_home_forest_title string optional Forest title. Example: Vườn thảo dược
     * @bodyParam mer_frontend_home_forest_description string optional Forest description. Example: Discover breathtaking forests from around the world
     * @bodyParam mer_frontend_home_forest_button_label string optional Forest button label. Example: Thăm vườn
     * @bodyParam mer_frontend_home_forest_button_url string optional Forest button URL. Example: /explore
     *
     * @bodyParam mer_frontend_home_footer_title string optional Footer company title. Example: CÔNG TY CỔ PHẦN ...
     * @bodyParam mer_frontend_home_footer_address string optional Footer address. Example: Địa chỉ: Hà Nội, Việt Nam
     * @bodyParam mer_frontend_home_footer_phone string optional Footer phone. Example: 0945673399
     * @bodyParam mer_frontend_home_footer_email string optional Footer email. Example: support@example.com
     * @bodyParam mer_frontend_home_footer_tax_code string optional Footer tax code. Example: 0110269973
     * @bodyParam mer_frontend_home_footer_business_hours string optional Footer business/license text. Example: Giấy chứng nhận đăng ký kinh doanh số: 0110269973
     * @bodyParam mer_frontend_home_footer_place_register string optional Footer place register. Example: Phòng Đăng ký kinh doanh, sở Kế hoạch & Đầu tư thành phố Hà Nội
     *
     * @response 200 {
     *   "success": true,
     *   "error": false,
     *   "message": "Cập nhật dữ liệu trang chủ thành công!",
     *   "timestamp": "2026-03-24T10:20:00+07:00",
     *   "data": {
     *     "page": 1,
     *     "per_page": 1,
     *     "total": 1,
     *     "last_page": 1,
     *     "heroSection": {
     *       "title": "MER BIO",
     *       "subtitle": "Hợp Chất Tự Nhiên",
     *       "description": "Mua sắm ngay hôm nay và nhận ưu đãi đặc biệt",
     *       "backgroundImage": "/images/hero/hero-banner.jpg",
     *       "button": {"label": "Mua ngay", "url": "/products"}
     *     }
     *   }
     * }
     */
    public function update(Request $request): JsonResponse
    {
        $payload = $this->normalizeUpdatePayload($request->all());

        $validator = Validator::make($payload, [
            'mer_company_name' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_default_status' => ['sometimes', 'required', 'in:published,draft,pending'],
            'mer_notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'mer_frontend_home_data_cache_ttl' => ['sometimes', 'nullable', 'integer', 'min:30', 'max:86400'],

            'mer_frontend_home_hero_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_hero_subtitle' => ['sometimes', 'nullable', 'string', 'max:500'],
            'mer_frontend_home_hero_description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'mer_frontend_home_hero_background_image' => ['sometimes', 'nullable', 'string', 'max:500'],
            'mer_frontend_home_hero_button_label' => ['sometimes', 'nullable', 'string', 'max:100'],
            'mer_frontend_home_hero_button_url' => ['sometimes', 'nullable', 'string', 'max:500'],

            'mer_frontend_home_featured_product_section_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_featured_product_ids' => ['sometimes', 'array'],
            'mer_frontend_home_featured_product_ids.*' => ['sometimes', 'integer', 'exists:mer_products,id'],
            'mer_frontend_home_featured_product_count' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:24'],
            'mer_frontend_home_featured_product_category_id' => ['sometimes', 'nullable', 'integer', 'exists:mer_product_categories,id'],
            'mer_frontend_home_featured_product_position' => ['sometimes', 'nullable', 'in:hero,top,middle,sidebar,bottom,footer'],

            'mer_frontend_home_featured_post_section_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_featured_post_ids' => ['sometimes', 'array'],
            'mer_frontend_home_featured_post_ids.*' => ['sometimes', 'integer', 'exists:mer_blog_posts,id'],
            'mer_frontend_home_featured_post_count' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:24'],
            'mer_frontend_home_featured_post_group' => ['sometimes', 'nullable', 'in:all,event,health,product,checkout'],
            'mer_frontend_home_featured_post_position' => ['sometimes', 'nullable', 'in:hero,top,middle,sidebar,bottom,footer'],

            'mer_frontend_home_experts_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_experts_subtitle' => ['sometimes', 'nullable', 'string', 'max:500'],
            'mer_frontend_home_experts_description' => ['sometimes', 'nullable', 'string', 'max:2000'],

            'mer_frontend_home_more_expert_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_more_expert_description' => ['sometimes', 'nullable', 'string', 'max:2000'],

            'mer_frontend_home_contact_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_contact_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'mer_frontend_home_contact_phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'mer_frontend_home_contact_address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'mer_frontend_home_contact_map_latitude' => ['sometimes', 'nullable', 'numeric', 'between:-90,90'],
            'mer_frontend_home_contact_map_longitude' => ['sometimes', 'nullable', 'numeric', 'between:-180,180'],

            'mer_frontend_home_forest_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_forest_description' => ['sometimes', 'nullable', 'string', 'max:2000'],
            'mer_frontend_home_forest_button_label' => ['sometimes', 'nullable', 'string', 'max:100'],
            'mer_frontend_home_forest_button_url' => ['sometimes', 'nullable', 'string', 'max:500'],

            'mer_frontend_home_footer_title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'mer_frontend_home_footer_address' => ['sometimes', 'nullable', 'string', 'max:1000'],
            'mer_frontend_home_footer_phone' => ['sometimes', 'nullable', 'string', 'max:50'],
            'mer_frontend_home_footer_email' => ['sometimes', 'nullable', 'email', 'max:255'],
            'mer_frontend_home_footer_tax_code' => ['sometimes', 'nullable', 'string', 'max:100'],
            'mer_frontend_home_footer_business_hours' => ['sometimes', 'nullable', 'string', 'max:500'],
            'mer_frontend_home_footer_place_register' => ['sometimes', 'nullable', 'string', 'max:1000'],
        ]);

        if ($validator->fails()) {
            return $this->legacyErrorResponse(
                'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
                400,
                $validator->errors()->toArray()
            );
        }

        $validated = $validator->validated();

        $settingsPayload = $validated;
        unset(
            $settingsPayload['mer_frontend_home_featured_product_ids'],
            $settingsPayload['mer_frontend_home_featured_post_ids']
        );

        setting()
            ->set(array_merge($settingsPayload, [
                'mer_frontend_home_data_cache_version' => now()->format('U.u'),
            ]))
            ->save();

        app(FrontendPageSettingService::class)->syncHomeLegacySettings($validated);

        $sections = $this->parseSections($request->input('sections'));
        $data = $this->homeDataService->getHomeData(true);

        if ($sections) {
            $data = $this->homeDataService->filterSections($data, $sections);
        }

        return $this->legacySuccessResponse($data, 'Cập nhật dữ liệu trang chủ thành công!');
    }

    protected function parseSections(mixed $sections): array
    {
        if (! $sections) {
            return [];
        }

        if (is_string($sections)) {
            return collect(explode(',', $sections))
                ->map(fn ($section) => trim((string) $section))
                ->filter()
                ->unique()
                ->values()
                ->all();
        }

        if (is_array($sections)) {
            return collect($sections)
                ->flatten()
                ->map(function ($section): array {
                    if (is_string($section) && str_contains($section, ',')) {
                        return explode(',', $section);
                    }

                    return [$section];
                })
                ->flatten()
                ->map(fn ($section) => trim((string) $section))
                ->filter()
                ->unique()
                ->values()
                ->all();
        }

        return [];
    }

    protected function normalizeUpdatePayload(array $payload): array
    {
        foreach ([
            'mer_frontend_home_data_cache_ttl',
            'mer_frontend_home_featured_product_count',
            'mer_frontend_home_featured_product_category_id',
            'mer_frontend_home_featured_post_count',
            'mer_frontend_home_contact_map_latitude',
            'mer_frontend_home_contact_map_longitude',
        ] as $key) {
            if (array_key_exists($key, $payload) && $payload[$key] === '') {
                $payload[$key] = null;
            }
        }

        foreach ([
            'mer_frontend_home_featured_product_ids',
            'mer_frontend_home_featured_post_ids',
        ] as $key) {
            if (array_key_exists($key, $payload)) {
                $payload[$key] = $this->normalizeIdList($payload[$key]);
            }
        }

        return $payload;
    }

    protected function normalizeIdList(mixed $value): array
    {
        if ($value === null || $value === '') {
            return [];
        }

        if (is_string($value)) {
            $value = explode(',', $value);
        }

        return collect(is_array($value) ? $value : [$value])
            ->flatten()
            ->map(fn ($item): int => (int) trim((string) $item))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    protected function legacySuccessResponse(mixed $data, string $message, int $statusCode = 200): JsonResponse
    {
        $response = $this->apiSuccessResponse($data, $message, $statusCode);
        $payload = $response->getData(true);
        $payload['error'] = false;

        return response()->json($payload, $statusCode);
    }

    protected function legacyErrorResponse(string $message, int $statusCode = 400, mixed $errors = null): JsonResponse
    {
        return $this->apiErrorResponse(
            $message,
            $statusCode,
            $errors,
            [
                'error' => true,
                'statusCode' => $statusCode,
                'errorMessage' => $message,
            ]
        );
    }
}
