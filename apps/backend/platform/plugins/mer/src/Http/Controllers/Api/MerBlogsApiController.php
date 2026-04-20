<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerBlogTag;
use Botble\Mer\Services\Frontend\BlogsDataService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;

class MerBlogsApiController extends BaseApiController
{
    public function __construct(protected BlogsDataService $blogsDataService)
    {
    }

    /**
     * Get blogs data
     *
     * Một API dùng chung cho `/events` và `/health`, phân biệt bằng query `category`.
     * Hỗ trợ danh sách, chi tiết, bài gần đây và bài liên quan ngay trên cùng endpoint.
     *
     * Frontend routes: `/events` và `/health` đều gọi cùng endpoint `/api/v1/mer/blogs`.
     * Khác nhau duy nhất là `category=event` hoặc `category=health`.
     *
     * Usage examples:
     * - `/api/v1/mer/blogs?category=event&page=1&per_page=9`
     * - `/api/v1/mer/blogs?category=health&page=1&per_page=9`
     * - `/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc`
     * - `/api/v1/mer/blogs?category=health&id=blog_301`
     * - `/api/v1/mer/blogs?category=health&recent=true&per_page=5`
     * - `/api/v1/mer/blogs?category=event&related_to=blog_201&per_page=9`
     *
     * @group MER
     * @subgroup Blogs
     * @operationId getBlogsData
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @queryParam category string required Danh mục frontend. Enum: event,health. Example: event
     * @queryParam page integer optional Trang hiện tại. Example: 1
     * @queryParam per_page integer optional Số item mỗi trang. Example: 9
     * @queryParam q string optional Từ khóa tìm kiếm. Example: thao duoc
     * @queryParam featured boolean optional Lọc bài viết nổi bật. Example: true
     * @queryParam id string optional Lấy chi tiết 1 bài theo id, hỗ trợ dạng `blog_201` hoặc `201`. Example: blog_301
     * @queryParam slug string optional Lấy chi tiết 1 bài theo slug. Example: hoi-thao-thao-duoc
     * @queryParam related_to string optional Lấy bài liên quan theo id bài viết. Example: blog_201
     * @queryParam recent boolean optional Lấy bài viết gần đây. Example: true
     *
     * @response 200 scenario="Danh sách bài viết" {
     *   "success": true,
     *   "error": false,
     *   "message": "Lấy dữ liệu blog thành công",
     *   "timestamp": "2026-03-24T03:30:00+00:00",
     *   "data": {
     *     "items": [
     *       {
     *         "id": "blog_201",
     *         "slug": "hoi-thao-thao-duoc",
     *         "title": "Hội thảo thảo dược",
     *         "excerpt": "Nội dung tóm tắt...",
     *         "content": "<p>Nội dung bài viết...</p>",
     *         "thumbnail": "https://cdn.example.com/blogs/event-1.jpg",
     *         "category": "event",
     *         "author": "MER Team",
     *         "featured": true,
     *         "publishedAt": "2026-03-15T03:00:00+00:00"
     *       }
     *     ],
     *     "page": 1,
     *     "per_page": 9,
     *     "total": 10,
     *     "last_page": 2
     *   }
     * }
     *
     * @response 404 scenario="Không tìm thấy bài viết" {
     *   "success": false,
     *   "error": true,
     *   "statusCode": 404,
     *   "errorMessage": "Không tìm thấy bài viết",
     *   "errors": null,
     *   "page": 1,
     *   "per_page": 20,
     *   "total": 0,
     *   "last_page": 1
     * }
     */
    public function index(Request $request): JsonResponse
    {
        $query = $this->normalizeBooleanQueryValues($request->query(), [
            'featured',
            'recent',
            'refresh',
        ]);

        $validated = Validator::make($query, [
            'category' => ['required', 'in:event,health'],
            'page' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100'],
            'q' => ['sometimes', 'nullable', 'string', 'max:255'],
            'featured' => ['sometimes', 'nullable', 'boolean'],
            'id' => ['sometimes', 'nullable', 'string', 'max:50'],
            'slug' => ['sometimes', 'nullable', 'string', 'max:255'],
            'related_to' => ['sometimes', 'nullable', 'string', 'max:50'],
            'recent' => ['sometimes', 'nullable', 'boolean'],
            'refresh' => ['sometimes', 'nullable', 'boolean'],
        ])->validate();

        $filters = [
            'category' => (string) $validated['category'],
            'page' => isset($validated['page']) ? (int) $validated['page'] : 1,
            'per_page' => isset($validated['per_page']) ? (int) $validated['per_page'] : null,
            'q' => (string) ($validated['q'] ?? ''),
            'featured' => array_key_exists('featured', $validated) ? $request->boolean('featured') : null,
            'id' => (string) ($validated['id'] ?? ''),
            'slug' => (string) ($validated['slug'] ?? ''),
            'related_to' => (string) ($validated['related_to'] ?? ''),
            'recent' => $request->boolean('recent'),
        ];

        $data = $this->blogsDataService->getBlogs(
            $filters,
            $request->boolean('refresh')
        );

        $sourceFound = (bool) ($data['source_found'] ?? true);
        unset($data['source_found']);

        if ($filters['related_to'] !== '' && ! $sourceFound) {
            return $this->notFoundJson('Không tìm thấy bài viết nguồn để lấy bài liên quan');
        }

        if (($filters['id'] !== '' || $filters['slug'] !== '') && (int) ($data['total'] ?? 0) === 0) {
            return $this->notFoundJson('Không tìm thấy bài viết');
        }

        return $this->legacySuccessResponse($data, 'Lấy dữ liệu blog thành công');
    }

    /**
     * Get all blog posts (management)
     *
     * API quản trị lấy danh sách bài viết blogs của plugin MER.
     *
     * @group MER
     * @subgroup Blogs
     * @operationId getAllBlogsForManagement
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @queryParam category string optional Lọc category alias. Enum: event,health. Example: event
     * @queryParam status string optional Lọc trạng thái. Enum: published,draft,pending. Example: published
     * @queryParam page integer optional Trang hiện tại. Example: 1
     * @queryParam per_page integer optional Số item mỗi trang. Example: 10
     * @queryParam q string optional Từ khóa tìm kiếm theo tiêu đề/tóm tắt/nội dung. Example: thao duoc
     * @queryParam featured boolean optional Lọc bài nổi bật. Example: true
     */
    public function getAll(Request $request): JsonResponse
    {
        $query = $this->normalizeBooleanQueryValues($request->query(), ['featured']);

        $validated = Validator::make($query, [
            'category' => ['sometimes', 'nullable', 'in:event,health'],
            'status' => ['sometimes', 'nullable', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
            'page' => ['sometimes', 'nullable', 'integer', 'min:1'],
            'per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100'],
            'q' => ['sometimes', 'nullable', 'string', 'max:255'],
            'featured' => ['sometimes', 'nullable', 'boolean'],
        ])->validate();

        $postsQuery = MerBlogPost::query()
            ->with(['categories', 'tags'])
            ->orderByDesc('published_at')
            ->orderByDesc('id');

        if (! empty($validated['category'])) {
            $this->applyFrontendCategoryScope($postsQuery, (string) $validated['category']);
        }

        if (! empty($validated['status'])) {
            $postsQuery->where('status', (string) $validated['status']);
        }

        if (array_key_exists('featured', $validated)) {
            $postsQuery->where('is_featured', $request->boolean('featured'));
        }

        $search = trim((string) ($validated['q'] ?? ''));

        if ($search !== '') {
            $likeKeyword = '%' . $search . '%';

            $postsQuery->where(function (Builder $searchQuery) use ($likeKeyword): void {
                $searchQuery
                    ->where('title', 'LIKE', $likeKeyword)
                    ->orWhere('excerpt', 'LIKE', $likeKeyword)
                    ->orWhere('content', 'LIKE', $likeKeyword)
                    ->orWhere('slug', 'LIKE', $likeKeyword);
            });
        }

        $perPage = max(1, min(100, (int) ($validated['per_page'] ?? 10)));
        $page = max(1, (int) ($validated['page'] ?? 1));

        $paginator = $postsQuery->paginate($perPage, ['*'], 'page', $page);

        return $this->legacySuccessResponse([
            'items' => $paginator->getCollection()
                ->map(fn (MerBlogPost $post): array => $this->transformManagePost($post))
                ->values()
                ->all(),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ], 'Lấy danh sách blog thành công');
    }

    /**
     * Get blog post by slug (management)
     *
     * @group MER
     * @subgroup Blogs
     * @operationId getBlogBySlugForManagement
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @urlParam slug string required Slug bài viết. Example: hoi-thao-thao-duoc
     * @queryParam category string optional Lọc theo category alias nếu cần. Enum: event,health. Example: event
     */
    public function getBySlug(Request $request, string $slug): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['sometimes', 'nullable', 'in:event,health'],
        ]);

        $query = MerBlogPost::query()->with(['categories', 'tags']);

        if (! empty($validated['category'])) {
            $this->applyFrontendCategoryScope($query, (string) $validated['category']);
        }

        $post = $query->where('slug', $slug)->first();

        if (! $post) {
            return $this->notFoundJson('Không tìm thấy bài viết');
        }

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->transformManagePost($post)),
            'Lấy chi tiết blog thành công'
        );
    }

    /**
     * Get blog post by id (management)
     *
     * @group MER
     * @subgroup Blogs
     * @operationId getBlogByIdForManagement
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @urlParam id integer required ID bài viết (hỗ trợ internal ID hoặc public ID mapping event=2xx, health=3xx). Example: 201
     */
    public function getById(int $id): JsonResponse
    {
        $post = MerBlogPost::query()
            ->with(['categories', 'tags'])
            ->find($id);

        if (! $post) {
            $post = MerBlogPost::query()
                ->with(['categories', 'tags'])
                ->where('public_id', $id)
                ->first();
        }

        if (! $post) {
            $categoryAlias = $this->inferCategoryAliasFromPublicNumericId($id);

            if ($categoryAlias) {
                $internalId = $this->blogsDataService
                    ->resolveInternalPostIdByPublicNumericId($categoryAlias, $id);

                if ($internalId) {
                    $post = MerBlogPost::query()
                        ->with(['categories', 'tags'])
                        ->find($internalId);
                }
            }
        }

        if (! $post) {
            return $this->notFoundJson('Không tìm thấy bài viết');
        }

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->transformManagePost($post)),
            'Lấy chi tiết blog thành công'
        );
    }

    /**
     * Create blog post (management)
     *
     * @group MER
     * @subgroup Blogs
     * @operationId createBlogForManagement
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @bodyParam category string required Category alias. Enum: event,health. Example: event
     * @bodyParam title string required Tiêu đề bài viết. Example: Hội thảo thảo dược
     * @bodyParam excerpt string optional Tóm tắt bài viết. Example: Nội dung tóm tắt...
     * @bodyParam content string optional Nội dung chi tiết HTML. Example: <p>Noi dung bai viet...</p>
     * @bodyParam thumbnail string optional Ảnh thumbnail URL/path. Example: https://cdn.example.com/blogs/event-1.jpg
     * @bodyParam featured boolean optional Đánh dấu nổi bật. Example: true
     * @bodyParam status string optional Trạng thái bài viết. Enum: published,draft,pending. Example: published
     * @bodyParam slug string optional Slug tùy chỉnh. Example: hoi-thao-thao-duoc
     * @bodyParam tags array optional Danh sách tags (tên tag). Example: ["thao-duoc","su-kien"]
     * @bodyParam category_ids array optional Danh sách category IDs cần liên kết thêm.
     * @bodyParam tag_ids array optional Danh sách tag IDs cần liên kết thêm.
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'category' => ['required', 'in:event,health'],
            'title' => ['required', 'string', 'max:250'],
            'excerpt' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'content' => ['sometimes', 'nullable', 'string', 'max:300000'],
            'thumbnail' => ['sometimes', 'nullable', 'string', 'max:500'],
            'featured' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'required', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
            'slug' => ['sometimes', 'nullable', 'string', 'max:250'],
            'tags' => ['sometimes', 'array'],
            'tags.*' => ['sometimes', 'string', 'max:120'],
            'category_ids' => ['sometimes', 'array'],
            'category_ids.*' => ['sometimes', 'integer', 'exists:mer_blog_categories,id'],
            'tag_ids' => ['sometimes', 'array'],
            'tag_ids.*' => ['sometimes', 'integer', 'exists:mer_blog_tags,id'],
            'published_at' => ['sometimes', 'nullable', 'date'],
            'author' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $categoryAlias = (string) $validated['category'];
        $frontendCategory = $this->resolveCategoryByAlias($categoryAlias, true);

        if (! $frontendCategory) {
            return $this->invalidJson(
                'Category mapping chưa hợp lệ. Vui lòng kiểm tra cài đặt Blogs API.',
                ['category' => ['Không tìm thấy category tương ứng với alias đã chọn.']]
            );
        }

        $slug = Str::slug((string) ($validated['slug'] ?? $validated['title']));
        $status = (string) ($validated['status'] ?? BaseStatusEnum::PUBLISHED);

        $post = MerBlogPost::query()->create([
            'public_id' => $this->nextPublicId($categoryAlias),
            'title' => (string) $validated['title'],
            'slug' => $this->makeUniquePostSlug($slug),
            'excerpt' => $validated['excerpt'] ?? null,
            'content' => $validated['content'] ?? null,
            'thumbnail' => $validated['thumbnail'] ?? null,
            'author_name' => trim((string) ($validated['author'] ?? '')) ?: $this->blogsDataService->getSettings()['defaultAuthor'],
            'is_featured' => (bool) ($validated['featured'] ?? false),
            'status' => $status,
            'published_at' => $this->normalizePublishedAt($validated['published_at'] ?? null, $status),
            'views' => 0,
        ]);

        $this->syncPostCategories($post, $categoryAlias, $validated['category_ids'] ?? []);
        $this->syncTagsByName($post, $validated['tags'] ?? [], $validated['tag_ids'] ?? []);

        $post->load(['categories', 'tags']);

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->transformManagePost($post)),
            'Tạo blog thành công',
            201
        );
    }

    /**
     * Update blog post (management)
     *
     * @group MER
     * @subgroup Blogs
     * @operationId updateBlogByIdForManagement
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @urlParam id integer required ID bài viết (internal ID hoặc public ID). Example: 201
     */
    public function updatePost(Request $request, int $id): JsonResponse
    {
        $post = MerBlogPost::query()
            ->with(['categories', 'tags'])
            ->where('id', $id)
            ->orWhere('public_id', $id)
            ->first();

        if (! $post) {
            return $this->notFoundJson('Không tìm thấy bài viết');
        }

        $validated = $request->validate([
            'category' => ['sometimes', 'required', 'in:event,health'],
            'title' => ['sometimes', 'required', 'string', 'max:250'],
            'excerpt' => ['sometimes', 'nullable', 'string', 'max:4000'],
            'content' => ['sometimes', 'nullable', 'string', 'max:300000'],
            'thumbnail' => ['sometimes', 'nullable', 'string', 'max:500'],
            'featured' => ['sometimes', 'boolean'],
            'status' => ['sometimes', 'required', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
            'slug' => ['sometimes', 'nullable', 'string', 'max:250'],
            'tags' => ['sometimes', 'array'],
            'tags.*' => ['sometimes', 'string', 'max:120'],
            'category_ids' => ['sometimes', 'array'],
            'category_ids.*' => ['sometimes', 'integer', 'exists:mer_blog_categories,id'],
            'tag_ids' => ['sometimes', 'array'],
            'tag_ids.*' => ['sometimes', 'integer', 'exists:mer_blog_tags,id'],
            'published_at' => ['sometimes', 'nullable', 'date'],
            'author' => ['sometimes', 'nullable', 'string', 'max:255'],
        ]);

        $categoryAlias = (string) ($validated['category'] ?? $this->resolveCategoryAliasByPost($post));
        $status = (string) ($validated['status'] ?? $post->status);

        if (array_key_exists('title', $validated)) {
            $post->title = (string) $validated['title'];
        }

        if (array_key_exists('excerpt', $validated)) {
            $post->excerpt = $validated['excerpt'];
        }

        if (array_key_exists('content', $validated)) {
            $post->content = $validated['content'];
        }

        if (array_key_exists('thumbnail', $validated)) {
            $post->thumbnail = $validated['thumbnail'];
        }

        if (array_key_exists('featured', $validated)) {
            $post->is_featured = (bool) $validated['featured'];
        }

        if (array_key_exists('status', $validated)) {
            $post->status = $status;
        }

        if (array_key_exists('author', $validated)) {
            $post->author_name = trim((string) ($validated['author'] ?? '')) ?: $this->blogsDataService->getSettings()['defaultAuthor'];
        }

        if (array_key_exists('published_at', $validated) || array_key_exists('status', $validated)) {
            $post->published_at = $this->normalizePublishedAt(
                $validated['published_at'] ?? null,
                $status,
                $post->published_at
            );
        }

        if (array_key_exists('slug', $validated) || array_key_exists('title', $validated)) {
            $slugSource = array_key_exists('title', $validated)
                ? (string) $validated['title']
                : (string) $post->title;
            $normalizedSlug = Str::slug($slugSource);

            if ($normalizedSlug !== '') {
                $post->slug = $this->makeUniquePostSlug($normalizedSlug, (int) $post->getKey());
            }
        }

        if (! $this->isPublicIdInRange((int) $post->public_id, $categoryAlias)) {
            $post->public_id = $this->nextPublicId($categoryAlias, (int) $post->getKey());
        }

        $post->save();

        $this->syncPostCategories($post, $categoryAlias, $validated['category_ids'] ?? []);

        if (array_key_exists('tags', $validated) || array_key_exists('tag_ids', $validated)) {
            $this->syncTagsByName(
                $post,
                $validated['tags'] ?? [],
                $validated['tag_ids'] ?? []
            );
        }

        $post->load(['categories', 'tags']);

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->transformManagePost($post)),
            'Cập nhật blog thành công'
        );
    }

    /**
     * Delete blog post (management)
     *
     * @group MER
     * @subgroup Blogs
     * @operationId deleteBlogByIdForManagement
     *
     * @header Accept string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @urlParam id integer required ID bài viết (internal ID hoặc public ID). Example: 201
     */
    public function deletePost(int $id): JsonResponse
    {
        $post = MerBlogPost::query()
            ->where('id', $id)
            ->orWhere('public_id', $id)
            ->first();

        if (! $post) {
            return $this->notFoundJson('Không tìm thấy bài viết');
        }

        $post->delete();

        return $this->legacySuccessResponse(
            $this->withSingletonPagination([
                'deleted' => true,
                'id' => 'blog_' . (int) $post->public_id,
            ]),
            'Xóa blog thành công'
        );
    }

    /**
     * Get blogs API settings
     *
     * @group MER
     * @subgroup Blogs
     * @operationId getBlogsDataSettings
     */
    public function settings(): JsonResponse
    {
        return $this->legacySuccessResponse(
            $this->withSingletonPagination($this->blogsDataService->getSettings()),
            'Lấy cấu hình Blogs API thành công'
        );
    }

    /**
     * Update blogs API settings
     *
     * Cập nhật cấu hình cho API `/api/v1/mer/blogs` (mapping category event/health, phân trang, cache...).
     *
     * @group MER
     * @subgroup Blogs
     * @operationId updateBlogsDataSettings
     *
     * @header Accept string required Example: application/json
     * @header Content-Type string required Example: application/json
     * @header X-API-KEY string required API key từ hệ thống. Example: xe5gtdPR8VvnEho1cxodziBmACQtxsJV
     *
     * @bodyParam eventCategorySlug string optional Slug category map cho `category=event`. Example: event
     * @bodyParam healthCategorySlug string optional Slug category map cho `category=health`. Example: health
     * @bodyParam defaultPerPage integer optional Số item mặc định mỗi trang. Example: 9
     * @bodyParam maxPerPage integer optional Giới hạn per_page tối đa. Example: 50
     * @bodyParam recentPerPage integer optional Số item mặc định khi query `recent=true` mà không truyền `per_page`. Example: 5
     * @bodyParam defaultAuthor string optional Tên tác giả fallback khi bài viết không có author. Example: MER Team
     * @bodyParam cacheTtl integer optional TTL cache blogs tính bằng giây (30-86400). Example: 300
     * @bodyParam notes string optional Ghi chú nội bộ. Example: Frontend events/health dùng chung endpoint /api/v1/mer/blogs
     */
    public function update(Request $request): JsonResponse
    {
        $payload = $this->extractUpdatePayload($request);

        $validator = Validator::make($payload, [
            'event_category_slug' => ['sometimes', 'nullable', 'string', 'max:120'],
            'health_category_slug' => ['sometimes', 'nullable', 'string', 'max:120'],
            'default_per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:50'],
            'max_per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100'],
            'recent_per_page' => ['sometimes', 'nullable', 'integer', 'min:1', 'max:100'],
            'default_author' => ['sometimes', 'nullable', 'string', 'max:255'],
            'cache_ttl' => ['sometimes', 'nullable', 'integer', 'min:30', 'max:86400'],
            'notes' => ['sometimes', 'nullable', 'string', 'max:2000'],
        ]);

        if ($validator->fails()) {
            return $this->invalidJson(
                'Dữ liệu không hợp lệ. Vui lòng kiểm tra lại.',
                $validator->errors()->toArray()
            );
        }

        $settings = $this->blogsDataService->updateSettings($validator->validated());

        return $this->legacySuccessResponse(
            $this->withSingletonPagination($settings),
            'Cập nhật cấu hình Blogs API thành công'
        );
    }

    protected function resolveCategorySlug(string $categoryAlias): string
    {
        $settings = $this->blogsDataService->getSettings();

        if ($categoryAlias === 'health') {
            return (string) ($settings['healthCategorySlug'] ?? 'health');
        }

        return (string) ($settings['eventCategorySlug'] ?? 'event');
    }

    protected function applyFrontendCategoryScope(Builder $query, string $categoryAlias): void
    {
        $categorySlug = $this->resolveCategorySlug($categoryAlias);
        [$minPublicId, $maxPublicId] = $this->publicIdRange($categoryAlias);

        $query
            ->whereBetween('public_id', [$minPublicId, $maxPublicId])
            ->whereHas('categories', fn (Builder $categoryQuery) => $categoryQuery->where('slug', $categorySlug));
    }

    protected function resolveCategoryByAlias(string $categoryAlias, bool $autoCreate = false): ?MerBlogCategory
    {
        $categorySlug = Str::slug($this->resolveCategorySlug($categoryAlias));

        if ($categorySlug === '') {
            return null;
        }

        $category = MerBlogCategory::query()
            ->where('slug', $categorySlug)
            ->first();

        if (! $category && $autoCreate) {
            $category = MerBlogCategory::query()->create([
                'name' => $categoryAlias === 'health' ? 'Health' : 'Events',
                'slug' => $this->makeUniqueCategorySlug($categorySlug),
                'description' => null,
                'parent_id' => null,
                'status' => BaseStatusEnum::PUBLISHED,
            ]);
        }

        return $category;
    }

    protected function syncPostCategories(MerBlogPost $post, string $categoryAlias, array $extraCategoryIds = []): void
    {
        $mainCategory = $this->resolveCategoryByAlias($categoryAlias, true);

        if (! $mainCategory) {
            return;
        }

        $categoryIds = collect($extraCategoryIds)
            ->map(fn ($id) => (int) $id)
            ->filter()
            ->push((int) $mainCategory->getKey())
            ->unique()
            ->values()
            ->all();

        $syncCategoryIds = MerBlogCategory::query()
            ->whereIn('id', $categoryIds)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $post->categories()->sync($syncCategoryIds);
    }

    protected function resolveCategoryAliasByPost(MerBlogPost $post): string
    {
        $post->loadMissing('categories');

        if ($this->isPublicIdInRange((int) $post->public_id, 'health')) {
            return 'health';
        }

        if ($this->isPublicIdInRange((int) $post->public_id, 'event')) {
            return 'event';
        }

        $settings = $this->blogsDataService->getSettings();
        $eventSlug = (string) ($settings['eventCategorySlug'] ?? 'event');
        $healthSlug = (string) ($settings['healthCategorySlug'] ?? 'health');

        foreach ($post->categories as $category) {
            $slug = (string) ($category->slug ?? '');

            if ($slug === $eventSlug) {
                return 'event';
            }

            if ($slug === $healthSlug) {
                return 'health';
            }
        }

        return 'event';
    }

    protected function syncTagsByName(MerBlogPost $post, array $tags, array $tagIds = []): void
    {
        $names = collect($tags)
            ->map(fn ($name) => trim((string) $name))
            ->filter()
            ->unique()
            ->values();

        $normalizedTagIds = collect($tagIds)
            ->map(fn ($id) => (int) $id)
            ->filter()
            ->unique()
            ->values()
            ->all();

        $createdTagIds = $names->map(function (string $name): int {
            $slug = Str::slug($name);

            if ($slug === '') {
                return 0;
            }

            $tag = MerBlogTag::query()->where('slug', $slug)->first();

            if (! $tag) {
                $tag = MerBlogTag::query()->create([
                    'name' => $name,
                    'slug' => $this->makeUniqueTagSlug($slug),
                    'description' => null,
                    'parent_id' => null,
                    'status' => BaseStatusEnum::PUBLISHED,
                ]);
            }

            return (int) $tag->getKey();
        })->filter()->all();

        $syncTagIds = MerBlogTag::query()
            ->whereIn('id', array_unique(array_merge($normalizedTagIds, $createdTagIds)))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $post->tags()->sync($syncTagIds);
    }

    protected function transformManagePost(MerBlogPost $post): array
    {
        $post->loadMissing(['categories', 'tags']);

        $defaultExcerpt = Str::limit(trim(strip_tags((string) ($post->content ?? ''))), 220);

        return [
            'id' => 'blog_' . (int) $post->public_id,
            'numeric_id' => (int) $post->getKey(),
            'public_numeric_id' => (int) $post->public_id,
            'slug' => (string) ($post->slug ?: Str::slug((string) $post->title)),
            'title' => (string) $post->title,
            'excerpt' => (string) ($post->excerpt ?: $defaultExcerpt),
            'content' => (string) ($post->content ?? ''),
            'thumbnail' => (string) ($post->thumbnail ?? ''),
            'category' => $this->resolveCategoryAliasByPost($post),
            'categories' => $post->categories
                ->map(fn (MerBlogCategory $category): array => [
                    'id' => (int) $category->getKey(),
                    'name' => (string) $category->name,
                    'slug' => (string) $category->slug,
                    'parent_id' => $category->parent_id ? (int) $category->parent_id : null,
                ])
                ->values()
                ->all(),
            'tags' => $post->tags
                ->map(fn (MerBlogTag $tag): array => [
                    'id' => (int) $tag->getKey(),
                    'name' => (string) $tag->name,
                    'slug' => (string) $tag->slug,
                    'parent_id' => $tag->parent_id ? (int) $tag->parent_id : null,
                ])
                ->values()
                ->all(),
            'author' => trim((string) $post->author_name) !== ''
                ? (string) $post->author_name
                : (string) $this->blogsDataService->getSettings()['defaultAuthor'],
            'featured' => (bool) $post->is_featured,
            'status' => (string) $post->status,
            'publishedAt' => ($post->published_at ?: $post->created_at)?->toIso8601String(),
            'createdAt' => $post->created_at?->toIso8601String(),
            'updatedAt' => $post->updated_at?->toIso8601String(),
        ];
    }

    protected function extractUpdatePayload(Request $request): array
    {
        $raw = $request->all();

        $mapping = [
            'event_category_slug' => ['event_category_slug', 'eventCategorySlug', 'mer_frontend_blogs_event_category_slug'],
            'health_category_slug' => ['health_category_slug', 'healthCategorySlug', 'mer_frontend_blogs_health_category_slug'],
            'default_per_page' => ['default_per_page', 'defaultPerPage', 'mer_frontend_blogs_default_per_page'],
            'max_per_page' => ['max_per_page', 'maxPerPage', 'mer_frontend_blogs_max_per_page'],
            'recent_per_page' => ['recent_per_page', 'recentPerPage', 'mer_frontend_blogs_recent_per_page'],
            'default_author' => ['default_author', 'defaultAuthor', 'mer_frontend_blogs_default_author'],
            'cache_ttl' => ['cache_ttl', 'cacheTtl', 'mer_frontend_blogs_cache_ttl'],
            'notes' => ['notes', 'mer_frontend_blogs_notes'],
        ];

        $payload = [];

        foreach ($mapping as $target => $sources) {
            foreach ($sources as $source) {
                if (array_key_exists($source, $raw)) {
                    $payload[$target] = $raw[$source];
                    break;
                }
            }
        }

        return $payload;
    }

    protected function inferCategoryAliasFromPublicNumericId(int $id): ?string
    {
        if ($id >= 201 && $id < 300) {
            return 'event';
        }

        if ($id >= 301 && $id < 400) {
            return 'health';
        }

        return null;
    }

    protected function normalizeBooleanQueryValues(array $query, array $keys): array
    {
        foreach ($keys as $key) {
            if (! array_key_exists($key, $query)) {
                continue;
            }

            $value = $query[$key];

            if (! is_string($value)) {
                continue;
            }

            $normalized = strtolower(trim($value));

            if ($normalized === 'true') {
                $query[$key] = 1;
                continue;
            }

            if ($normalized === 'false') {
                $query[$key] = 0;
            }
        }

        return $query;
    }

    protected function makeUniquePostSlug(string $slug, ?int $ignoreId = null): string
    {
        $normalized = trim($slug);

        if ($normalized === '') {
            $normalized = 'post';
        }

        $candidate = $normalized;
        $increment = 1;

        while (
            MerBlogPost::query()
                ->where('slug', $candidate)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $increment++;
            $candidate = $normalized . '-' . $increment;
        }

        return $candidate;
    }

    protected function makeUniqueCategorySlug(string $slug): string
    {
        $normalized = trim($slug);

        if ($normalized === '') {
            $normalized = 'category';
        }

        $candidate = $normalized;
        $increment = 1;

        while (MerBlogCategory::query()->where('slug', $candidate)->exists()) {
            $increment++;
            $candidate = $normalized . '-' . $increment;
        }

        return $candidate;
    }

    protected function makeUniqueTagSlug(string $slug): string
    {
        $normalized = trim($slug);

        if ($normalized === '') {
            $normalized = 'tag';
        }

        $candidate = $normalized;
        $increment = 1;

        while (MerBlogTag::query()->where('slug', $candidate)->exists()) {
            $increment++;
            $candidate = $normalized . '-' . $increment;
        }

        return $candidate;
    }

    protected function nextPublicId(string $alias, ?int $ignorePostId = null): int
    {
        [$min, $max] = $this->publicIdRange($alias);

        $query = MerBlogPost::query()->whereBetween('public_id', [$min, $max]);

        if ($ignorePostId) {
            $query->where('id', '!=', $ignorePostId);
        }

        $currentMax = (int) ($query->max('public_id') ?? 0);

        if ($currentMax < $min) {
            return $min;
        }

        if ($currentMax >= $max) {
            $globalMax = (int) (MerBlogPost::query()
                ->when($ignorePostId, fn ($builder) => $builder->where('id', '!=', $ignorePostId))
                ->max('public_id') ?? 0);

            return max($globalMax + 1, $max + 1);
        }

        return $currentMax + 1;
    }

    protected function isPublicIdInRange(int $publicId, string $alias): bool
    {
        [$min, $max] = $this->publicIdRange($alias);

        return $publicId >= $min && $publicId <= $max;
    }

    protected function publicIdRange(string $alias): array
    {
        if ($alias === 'health') {
            return [301, 399];
        }

        return [201, 299];
    }

    protected function normalizePublishedAt(mixed $publishedAt, string $status, mixed $current = null): ?Carbon
    {
        if ($publishedAt) {
            return Carbon::parse($publishedAt);
        }

        if ($current) {
            return Carbon::parse($current);
        }

        if ($status === BaseStatusEnum::PUBLISHED) {
            return now();
        }

        return null;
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

    protected function withSingletonPagination(array $payload): array
    {
        return array_merge($payload, [
            'page' => 1,
            'per_page' => 1,
            'total' => 1,
            'last_page' => 1,
        ]);
    }

    protected function notFoundJson(string $message): JsonResponse
    {
        return $this->legacyErrorResponse($message, 404);
    }

    protected function invalidJson(string $message, ?array $errors = null): JsonResponse
    {
        return $this->legacyErrorResponse($message, 400, $errors);
    }
}
