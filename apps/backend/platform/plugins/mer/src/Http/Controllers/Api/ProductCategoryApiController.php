<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerProductCategory;
use Botble\Mer\Models\MerProductCategoryActivityLog;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

/**
     * @group MER
     * @subgroup Product
 */
class ProductCategoryApiController extends BaseApiController
{
    /**
     * Get product categories list
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page (max 100). Example: 20
     * @queryParam is_featured boolean Filter by featured status. Example: true
     * @queryParam parent_id integer Filter by parent category ID. Example: 1
     * @queryParam status string Filter by status (published, draft, pending). Example: published
     * @queryParam q string Search by name. Example: Combo
     */
    public function index(Request $request): JsonResponse
    {
        $query = MerProductCategory::query()
            ->orderBy('order')
            ->orderBy('name');

        if ($request->has('is_featured')) {
            $query->where('is_featured', $request->boolean('is_featured'));
        }

        if ($request->has('parent_id')) {
            $parentId = $request->input('parent_id');

            if ($parentId === 'null' || $parentId === null || $parentId === '') {
                $query->whereNull('parent_id');
            } else {
                $query->where('parent_id', (int) $parentId);
            }
        }

        $status = strtolower(trim((string) $request->input('status', '')));
        $includeAllStatus = $request->boolean('all_status');

        if ($status !== '' && $status !== 'all') {
            $query->where('status', $status);
        } elseif (! $includeAllStatus) {
            $query->where('status', 'published');
        }

        if ($q = trim((string) $request->input('q', ''))) {
            $query->where('name', 'like', "%{$q}%");
        }

        $paginator = $query
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return $this->apiPaginatedResponse(
            $paginator,
            $paginator->items(),
            'Product categories retrieved successfully'
        );
    }

    /**
     * Get product category detail
     *
     * @urlParam id string required Product category ID or slug. Example: 1
     */
    public function show(string $id): JsonResponse
    {
        $query = MerProductCategory::query()->where('status', 'published');

        $category = is_numeric($id)
            ? $query->where('id', (int) $id)->first()
            : $query->where('slug', $id)->first();

        if (! $category) {
            return $this->apiNotFoundResponse('Product category not found');
        }

        $category->load('children');

        return $this->apiSuccessResponse($category, 'Product category retrieved successfully');
    }

    /**
     * Create product category
     *
     * @bodyParam name string required Product category name. Example: Combo Cỏ Phượng
     * @bodyParam slug string Product category slug (auto-generated if empty). Example: combo-co-phuong
     * @bodyParam description string Product category description. Example: Nước uống tăng lực
     * @bodyParam parent_id integer Parent category ID. Example: 1
     * @bodyParam image_url string Image URL. Example: https://...
     * @bodyParam is_featured boolean Featured status. Example: true
     * @bodyParam status string Status (published, draft, pending). Example: published
     * @bodyParam order integer Display order. Example: 1
     */
    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:5000',
            'parent_id' => 'nullable|integer|exists:mer_product_categories,id',
            'image_url' => 'nullable|string|max:500',
            'is_featured' => 'nullable|boolean',
            'status' => 'required|string|in:published,draft,pending',
            'order' => 'nullable|integer|min:0',
        ]);

        $validated['slug'] = $validated['slug'] ?: Str::slug($validated['name']);
        $validated['slug'] = $this->makeUniqueSlug($validated['slug']);
        $validated['is_featured'] = $validated['is_featured'] ?? false;
        $validated['order'] = $validated['order'] ?? 0;

        $category = MerProductCategory::query()->create($validated);

        MerProductCategoryActivityLog::log('created', (int) $category->id, 'Product category created via API');

        return $this->apiSuccessResponse($category, 'Product category created successfully', 201);
    }

    /**
     * Update product category
     *
     * @urlParam id integer required Product category ID. Example: 1
     */
    public function update(Request $request, string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid product category ID', 400);
        }

        $category = MerProductCategory::query()->find((int) $id);

        if (! $category) {
            return $this->apiNotFoundResponse('Product category not found');
        }

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'description' => 'nullable|string|max:5000',
            'parent_id' => 'nullable|integer|exists:mer_product_categories,id',
            'image_url' => 'nullable|string|max:500',
            'is_featured' => 'nullable|boolean',
            'status' => 'sometimes|required|string|in:published,draft,pending',
            'order' => 'nullable|integer|min:0',
        ]);

        if (isset($validated['slug']) || isset($validated['name'])) {
            $slug = $validated['slug'] ?? Str::slug($validated['name'] ?? $category->name);
            $validated['slug'] = $this->makeUniqueSlug($slug, (int) $id);
        }

        $category->update($validated);

        MerProductCategoryActivityLog::log('updated', (int) $category->id, 'Product category updated via API');

        return $this->apiSuccessResponse($category->fresh(), 'Product category updated successfully');
    }

    /**
     * Delete product category
     *
     * @urlParam id integer required Product category ID. Example: 1
     */
    public function destroy(string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid product category ID', 400);
        }

        $category = MerProductCategory::query()->find((int) $id);

        if (! $category) {
            return $this->apiNotFoundResponse('Product category not found');
        }

        MerProductCategoryActivityLog::log('deleted', (int) $category->id, 'Product category deleted via API');
        $category->delete();

        return $this->apiSuccessResponse(null, 'Product category deleted successfully');
    }

    protected function makeUniqueSlug(string $slug, ?int $ignoreId = null): string
    {
        $baseSlug = $slug;
        $counter = 1;

        while (MerProductCategory::query()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $baseSlug . '-' . $counter++;
        }

        return $slug;
    }
}
