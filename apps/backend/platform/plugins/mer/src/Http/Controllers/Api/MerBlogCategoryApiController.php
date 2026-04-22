<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerBlogCategory;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * @group MER
 * @subgroup Blogs
 * @authenticated
 */
class MerBlogCategoryApiController extends BaseApiController
{
    /**
     * Get blog categories
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam search string Search by name, slug, description. No-example
     * @queryParam status string Filter by status (published, draft, pending). No-example
     * @queryParam parent_id integer Filter by parent category id. No-example
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerBlogCategory::query()
            ->withCount('posts')
            ->orderBy('name');

        $search = trim((string) $request->input('search', $request->input('q', '')));

        if ($search !== '') {
            $like = '%' . $search . '%';

            $query->where(function ($builder) use ($like): void {
                $builder
                    ->where('name', 'like', $like)
                    ->orWhere('slug', 'like', $like)
                    ->orWhere('description', 'like', $like);
            });
        }

        $status = trim((string) $request->input('status', ''));

        if (in_array($status, [BaseStatusEnum::PUBLISHED, BaseStatusEnum::DRAFT, BaseStatusEnum::PENDING], true)) {
            $query->where('status', $status);
        }

        if ($request->has('parent_id')) {
            $parentId = trim((string) $request->input('parent_id'));

            if ($parentId === '' || $parentId === 'null' || $parentId === 'root') {
                $query->whereNull('parent_id');
            } elseif (ctype_digit($parentId)) {
                $query->where('parent_id', (int) $parentId);
            }
        }

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        $items = $paginator->getCollection()->map(
            fn (MerBlogCategory $category): array => $this->toResource($category)
        );

        return $this->apiPaginatedResponse($paginator, $items, 'Blog categories retrieved successfully');
    }

    /**
     * Get blog category detail
     *
     * @urlParam id integer required Category ID. Example: 12
     */
    public function show(int $id): JsonResponse
    {
        $category = MerBlogCategory::query()
            ->withCount('posts')
            ->find($id);

        if (! $category) {
            return $this->apiNotFoundResponse('Blog category not found');
        }

        return $this->apiSuccessResponse(
            $this->toResource($category),
            'Blog category retrieved successfully'
        );
    }

    /**
     * Create blog category
     *
     * @bodyParam name string required Category name. Example: Case Study
     * @bodyParam slug string optional Category slug. Example: case-study
     * @bodyParam description string optional Category description. No-example
     * @bodyParam parent_id integer optional Parent category ID. Example: 2
     * @bodyParam status string optional Status (published, draft, pending). Example: published
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'parent_id' => ['nullable', 'integer', 'exists:mer_blog_categories,id'],
            'status' => ['nullable', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
        ]);

        $slugSource = trim((string) ($validated['slug'] ?? $validated['name']));

        $category = MerBlogCategory::query()->create([
            'name' => (string) $validated['name'],
            'slug' => $this->makeUniqueSlug($slugSource),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => (string) ($validated['status'] ?? BaseStatusEnum::PUBLISHED),
        ]);

        $category->loadCount('posts');

        return $this->apiSuccessResponse(
            $this->toResource($category),
            'Blog category created successfully',
            201
        );
    }

    /**
     * Update blog category
     *
     * @urlParam id integer required Category ID. Example: 12
     */
    public function update(int $id, Request $request): JsonResponse
    {
        $category = MerBlogCategory::query()->find($id);

        if (! $category) {
            return $this->apiNotFoundResponse('Blog category not found');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'parent_id' => ['nullable', 'integer', 'exists:mer_blog_categories,id'],
            'status' => ['nullable', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
        ]);

        if (array_key_exists('parent_id', $validated) && (int) ($validated['parent_id'] ?? 0) === $id) {
            return $this->apiErrorResponse('Category cannot be parent of itself', 422);
        }

        if (array_key_exists('name', $validated)) {
            $category->name = (string) $validated['name'];
        }

        if (array_key_exists('description', $validated)) {
            $category->description = $validated['description'] ?? null;
        }

        if (array_key_exists('parent_id', $validated)) {
            $category->parent_id = $validated['parent_id'] ?? null;
        }

        if (array_key_exists('status', $validated)) {
            $category->status = (string) $validated['status'];
        }

        if (array_key_exists('slug', $validated) || array_key_exists('name', $validated)) {
            $slugSource = trim((string) ($validated['slug'] ?? $category->name));
            $category->slug = $this->makeUniqueSlug($slugSource, $id);
        }

        $category->save();
        $category->refresh()->loadCount('posts');

        return $this->apiSuccessResponse(
            $this->toResource($category),
            'Blog category updated successfully'
        );
    }

    /**
     * Delete blog category
     *
     * @urlParam id integer required Category ID. Example: 12
     */
    public function destroy(int $id): JsonResponse
    {
        $category = MerBlogCategory::query()->find($id);

        if (! $category) {
            return $this->apiNotFoundResponse('Blog category not found');
        }

        $category->delete();

        return $this->apiSuccessResponse(null, 'Blog category deleted successfully');
    }

    protected function toResource(MerBlogCategory $category): array
    {
        return [
            'id' => (int) $category->id,
            'name' => (string) $category->name,
            'slug' => (string) $category->slug,
            'description' => (string) ($category->description ?? ''),
            'parent_id' => $category->parent_id ? (int) $category->parent_id : null,
            'status' => (string) $category->status,
            'posts_count' => (int) ($category->posts_count ?? 0),
            'created_at' => $category->created_at?->toIso8601String(),
            'updated_at' => $category->updated_at?->toIso8601String(),
        ];
    }

    protected function makeUniqueSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source);

        if ($base === '') {
            $base = 'blog-category';
        }

        $candidate = $base;
        $suffix = 1;

        while (
            MerBlogCategory::query()
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->where('slug', $candidate)
                ->exists()
        ) {
            $candidate = $base . '-' . $suffix;
            $suffix++;
        }

        return $candidate;
    }
}
