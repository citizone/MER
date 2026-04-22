<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerBlogTag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
 * @group MER
 * @subgroup Blogs
 * @authenticated
 */
class MerBlogTagApiController extends BaseApiController
{
    /**
     * Get blog tags
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page. Example: 20
     * @queryParam search string Search by name, slug, description. No-example
     * @queryParam status string Filter by status (published, draft, pending). No-example
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerBlogTag::query()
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
            fn (MerBlogTag $tag): array => $this->toResource($tag)
        );

        return $this->apiPaginatedResponse($paginator, $items, 'Blog tags retrieved successfully');
    }

    /**
     * Get blog tag detail
     *
     * @urlParam id integer required Tag ID. Example: 8
     */
    public function show(int $id): JsonResponse
    {
        $tag = MerBlogTag::query()
            ->withCount('posts')
            ->find($id);

        if (! $tag) {
            return $this->apiNotFoundResponse('Blog tag not found');
        }

        return $this->apiSuccessResponse(
            $this->toResource($tag),
            'Blog tag retrieved successfully'
        );
    }

    /**
     * Create blog tag
     *
     * @bodyParam name string required Tag name. Example: affiliate
     * @bodyParam slug string optional Tag slug. Example: affiliate
     * @bodyParam description string optional Tag description. No-example
     * @bodyParam parent_id integer optional Parent tag ID. Example: 2
     * @bodyParam status string optional Status (published, draft, pending). Example: published
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'parent_id' => ['nullable', 'integer', 'exists:mer_blog_tags,id'],
            'status' => ['nullable', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
        ]);

        $slugSource = trim((string) ($validated['slug'] ?? $validated['name']));

        $tag = MerBlogTag::query()->create([
            'name' => (string) $validated['name'],
            'slug' => $this->makeUniqueSlug($slugSource),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => (string) ($validated['status'] ?? BaseStatusEnum::PUBLISHED),
        ]);

        $tag->loadCount('posts');

        return $this->apiSuccessResponse(
            $this->toResource($tag),
            'Blog tag created successfully',
            201
        );
    }

    /**
     * Update blog tag
     *
     * @urlParam id integer required Tag ID. Example: 8
     */
    public function update(int $id, Request $request): JsonResponse
    {
        $tag = MerBlogTag::query()->find($id);

        if (! $tag) {
            return $this->apiNotFoundResponse('Blog tag not found');
        }

        $validated = $request->validate([
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'slug' => ['nullable', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:4000'],
            'parent_id' => ['nullable', 'integer', 'exists:mer_blog_tags,id'],
            'status' => ['nullable', 'in:' . implode(',', [
                BaseStatusEnum::PUBLISHED,
                BaseStatusEnum::DRAFT,
                BaseStatusEnum::PENDING,
            ])],
        ]);

        if (array_key_exists('parent_id', $validated) && (int) ($validated['parent_id'] ?? 0) === $id) {
            return $this->apiErrorResponse('Tag cannot be parent of itself', 422);
        }

        if (array_key_exists('name', $validated)) {
            $tag->name = (string) $validated['name'];
        }

        if (array_key_exists('description', $validated)) {
            $tag->description = $validated['description'] ?? null;
        }

        if (array_key_exists('parent_id', $validated)) {
            $tag->parent_id = $validated['parent_id'] ?? null;
        }

        if (array_key_exists('status', $validated)) {
            $tag->status = (string) $validated['status'];
        }

        if (array_key_exists('slug', $validated) || array_key_exists('name', $validated)) {
            $slugSource = trim((string) ($validated['slug'] ?? $tag->name));
            $tag->slug = $this->makeUniqueSlug($slugSource, $id);
        }

        $tag->save();
        $tag->refresh()->loadCount('posts');

        return $this->apiSuccessResponse(
            $this->toResource($tag),
            'Blog tag updated successfully'
        );
    }

    /**
     * Delete blog tag
     *
     * @urlParam id integer required Tag ID. Example: 8
     */
    public function destroy(int $id): JsonResponse
    {
        $tag = MerBlogTag::query()->find($id);

        if (! $tag) {
            return $this->apiNotFoundResponse('Blog tag not found');
        }

        $tag->delete();

        return $this->apiSuccessResponse(null, 'Blog tag deleted successfully');
    }

    protected function toResource(MerBlogTag $tag): array
    {
        return [
            'id' => (int) $tag->id,
            'name' => (string) $tag->name,
            'slug' => (string) $tag->slug,
            'description' => (string) ($tag->description ?? ''),
            'parent_id' => $tag->parent_id ? (int) $tag->parent_id : null,
            'status' => (string) $tag->status,
            'posts_count' => (int) ($tag->posts_count ?? 0),
            'created_at' => $tag->created_at?->toIso8601String(),
            'updated_at' => $tag->updated_at?->toIso8601String(),
        ];
    }

    protected function makeUniqueSlug(string $source, ?int $ignoreId = null): string
    {
        $base = Str::slug($source);

        if ($base === '') {
            $base = 'blog-tag';
        }

        $candidate = $base;
        $suffix = 1;

        while (
            MerBlogTag::query()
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
