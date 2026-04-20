<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Support\MerMediaStorage;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

/**
     * @group MER
     * @subgroup Categories
 */
class CategoryApiController extends BaseApiController
{
    private const CACHE_VERSION_KEY = 'mer:api:category:version';

    private const DEFAULT_CACHE_TTL_SECONDS = 180;

    /**
     * GET /api/v1/mer/categories
     *
     * @queryParam page int optional
     * @queryParam per_page int optional Default: 20
     * @queryParam q string optional Search by name
     * @queryParam status string optional active|inactive
     * @queryParam id int optional Get single category
     */
    public function index(Request $request): JsonResponse
    {
        if ($id = $request->integer('id')) {
            $payload = Cache::remember(
                sprintf('mer:api:category:show:v%s:%s', $this->cacheVersion(), $id),
                now()->addSeconds($this->cacheTtlSeconds()),
                function () use ($id): ?array {
                    $category = MerCategory::query()->find($id);

                    return $category ? $this->format($category) : null;
                }
            );

            if (! $payload) {
                return $this->apiNotFoundResponse('Category not found');
            }

            return $this->apiSuccessResponse(
                $payload,
                'Lấy dữ liệu danh mục thành công'
            );
        }

        $cacheKey = sprintf(
            'mer:api:category:index:v%s:%s',
            $this->cacheVersion(),
            sha1(json_encode($request->query(), JSON_UNESCAPED_UNICODE))
        );

        $payload = Cache::remember(
            $cacheKey,
            now()->addSeconds($this->cacheTtlSeconds()),
            fn (): array => $this->buildListPayload($request)
        );

        return $this->apiSuccessResponse($payload, 'Lấy dữ liệu danh mục thành công');
    }

    /**
     * POST /api/v1/mer/categories
     *
     * @authenticated
     * @bodyParam image_url string optional Category image path or URL.
     */
    public function store(Request $request): JsonResponse
    {
        $data = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'image_url' => 'nullable|string|max:500',
            'content' => 'nullable|string',
            'note' => 'nullable|string|max:1000',
            'status' => 'required|in:active,inactive',
            'order' => 'nullable|integer|min:0',
        ]);

        $slug = Str::slug($data['slug'] ?? $data['name']);
        $data['slug'] = MerCategory::makeUniqueSlug($slug);
        $data['order'] = $data['order'] ?? 0;
        $data['image_url'] = $this->normalizeOptionalMediaPath($data['image_url'] ?? null);

        $category = MerCategory::query()->create($data);
        $this->touchCacheVersion();

        return $this->apiSuccessResponse($this->format($category), 'Category created', 201);
    }

    /**
     * GET /api/v1/mer/categories/{id}
     */
    public function show(string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid category ID', 400);
        }

        $payload = Cache::remember(
            sprintf('mer:api:category:show:v%s:%s', $this->cacheVersion(), $id),
            now()->addSeconds($this->cacheTtlSeconds()),
            function () use ($id): ?array {
                $category = MerCategory::query()->find((int) $id);

                return $category ? $this->format($category) : null;
            }
        );

        if (! $payload) {
            return $this->apiNotFoundResponse('Category not found');
        }

        return $this->apiSuccessResponse($payload, 'Lấy dữ liệu danh mục thành công');
    }

    /**
     * PUT /api/v1/mer/categories/{id}
     *
     * @authenticated
     * @bodyParam image_url string optional Category image path or URL.
     */
    public function update(Request $request, string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid category ID', 400);
        }

        $category = MerCategory::query()->find((int) $id);

        if (! $category) {
            return $this->apiNotFoundResponse('Category not found');
        }

        $data = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'image_url' => 'nullable|string|max:500',
            'content' => 'nullable|string',
            'note' => 'nullable|string|max:1000',
            'status' => 'sometimes|required|in:active,inactive',
            'order' => 'nullable|integer|min:0',
        ]);

        if (isset($data['name']) || isset($data['slug'])) {
            $slug = Str::slug($data['slug'] ?? $data['name'] ?? $category->name);
            $data['slug'] = MerCategory::makeUniqueSlug($slug, (int) $id);
        }

        if (array_key_exists('image_url', $data)) {
            $data['image_url'] = $this->normalizeOptionalMediaPath($data['image_url']);
        }

        $category->fill($data)->save();
        $this->touchCacheVersion();

        return $this->apiSuccessResponse($this->format($category->fresh()), 'Category updated successfully');
    }

    /**
     * DELETE /api/v1/mer/categories/{id}
     * @authenticated
     */
    public function destroy(string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid category ID', 400);
        }

        $category = MerCategory::query()->find((int) $id);

        if (! $category) {
            return $this->apiNotFoundResponse('Category not found');
        }

        $category->delete();
        $this->touchCacheVersion();

        return $this->apiSuccessResponse(null, 'Category deleted');
    }

    private function format(MerCategory $category): array
    {
        $normalizedImagePath = $this->normalizeOptionalMediaPath($category->image_url);

        return [
            'id' => (string) $category->id,
            'name' => $category->name,
            'slug' => $category->slug,
            'image_path' => $normalizedImagePath,
            'image_url' => $this->resolveMediaPublicUrl($normalizedImagePath),
            'content' => $category->content,
            'note' => $category->note,
            'status' => $category->status,
            'order' => $category->order,
            'created_at' => $category->created_at?->toIso8601String(),
            'updated_at' => $category->updated_at?->toIso8601String(),
        ];
    }

    protected function resolveMediaPublicUrl(?string $rawValue): ?string
    {
        $value = trim((string) $rawValue);

        if ($value === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $value)) {
            return $value;
        }

        $normalizedPath = MerMediaStorage::normalizePath($value);

        if (! $normalizedPath) {
            return null;
        }

        return MerMediaStorage::toPublicUrl($normalizedPath) ?? url('/' . ltrim($normalizedPath, '/'));
    }

    protected function normalizeOptionalMediaPath(mixed $value): ?string
    {
        $normalized = trim((string) ($value ?? ''));

        if ($normalized === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $normalized)) {
            $host = parse_url($normalized, PHP_URL_HOST);
            $appHost = parse_url(url('/'), PHP_URL_HOST);

            if (
                is_string($host)
                && $host !== ''
                && is_string($appHost)
                && $appHost !== ''
                && strcasecmp($host, $appHost) === 0
            ) {
                return MerMediaStorage::normalizePath($normalized) ?: null;
            }

            return $normalized;
        }

        return MerMediaStorage::normalizePath($normalized) ?: null;
    }

    protected function buildListPayload(Request $request): array
    {
        $query = MerCategory::query()->orderBy('order')->orderBy('name');

        if ($q = trim((string) $request->input('q', ''))) {
            $query->where('name', 'like', "%{$q}%");
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return [
            'items' => $paginator->getCollection()->map(fn (MerCategory $category): array => $this->format($category))->values()->all(),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ];
    }

    protected function cacheVersion(): int
    {
        return (int) Cache::get(self::CACHE_VERSION_KEY, 1);
    }

    protected function touchCacheVersion(): void
    {
        Cache::forever(self::CACHE_VERSION_KEY, $this->cacheVersion() + 1);
    }

    protected function cacheTtlSeconds(): int
    {
        $ttl = (int) setting('mer_category_api_cache_ttl', self::DEFAULT_CACHE_TTL_SECONDS);

        return min(max($ttl, 30), 1800);
    }
}
