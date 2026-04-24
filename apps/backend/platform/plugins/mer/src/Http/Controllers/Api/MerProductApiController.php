<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Http\Resources\MerProductResource;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Models\MerMediaAlbumItem;
use Botble\Mer\Models\MerMediaUsage;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductActivityLog;
use Botble\Media\Models\MediaFile;
use Botble\Mer\Support\MerMediaStorage;
use Botble\Mer\Support\MerProductImageHelper;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Throwable;

/**
     * @group MER
     * @subgroup Product
 */
class MerProductApiController extends BaseApiController
{
    private const CACHE_VERSION_KEY = 'mer:api:product:version';

    private const DEFAULT_CACHE_TTL_SECONDS = 120;

    /**
     * GET - All
     *
     * @queryParam page integer Page number. Example: 1
     * @queryParam per_page integer Items per page (max 100). Example: 20
     * @queryParam category_id integer Filter by category ID. Example: 40
     * @queryParam is_featured boolean Filter by featured status. Example: true
     * @queryParam status string Filter by status (published, draft, pending). Example: published
     * @queryParam min_price number Minimum price filter. Example: 100000
     * @queryParam max_price number Maximum price filter. Example: 500000
     * @queryParam in_stock boolean Filter products in stock. Example: true
     * @queryParam q string Search by name or SKU. Example: iPhone
     * @queryParam sort_by string Sort field (name, price, created_at, updated_at, quantity, order). Example: price
     * @queryParam sort_order string Sort order (asc, desc). Example: desc
     */
    public function index(Request $request): JsonResponse
    {
        $cacheKey = sprintf(
            'mer:api:product:index:v%s:%s',
            $this->cacheVersion(),
            sha1(json_encode($request->query(), JSON_UNESCAPED_UNICODE))
        );

        $payload = $this->rememberPayload(
            $cacheKey,
            fn (): array => $this->buildIndexPayload($request)
        );

        return $this->apiSuccessResponse($payload, 'Product list retrieved successfully');
    }

    /**
     * GET - Detail
     *
     * @urlParam id string required Product ID or slug. Example: 80
     */
    public function show(string $id): JsonResponse
    {
        $cacheKey = sprintf('mer:api:product:show:v%s:%s', $this->cacheVersion(), $id);

        $payload = $this->rememberPayload(
            $cacheKey,
            function () use ($id): ?array {
                $query = MerProduct::query()->with(['category', 'mediaUsages']);

                $product = is_numeric($id)
                    ? $query->find((int) $id)
                    : $query->where('slug', $id)->first();

                if (! $product) {
                    return null;
                }

                return $this->withSingletonPagination(
                    (new MerProductResource($product))->resolve()
                );
            }
        );

        if (! $payload) {
            return $this->apiNotFoundResponse('Product not found');
        }

        return $this->apiSuccessResponse($payload, 'Product retrieved successfully');
    }

    /**
     * POST - Create
     *
     * @bodyParam name string required Product name. Example: iPhone 15 Pro Max
     * @bodyParam slug string Product slug (auto-generated if empty). Example: iphone-15-pro-max
     * @bodyParam description string Product short description. Example: Latest iPhone model
     * @bodyParam content string Full product content/details. Example: Detailed specifications...
     * @bodyParam sku string Product SKU code. Example: IP15PM-256-BLK
     * @bodyParam price number required Product price. Example: 29990000
     * @bodyParam sale_price number Sale/discount price. Example: 27990000
     * @bodyParam quantity integer Stock quantity. Example: 50
     * @bodyParam status string Status (published, draft, pending). Example: published
     * @bodyParam is_featured boolean Featured product. Example: true
     * @bodyParam category_id integer Category ID. Example: 40
     * @bodyParam image string Main product image URL/path. Example: images/mer-products/product-1.png
     * @bodyParam images array Gallery images URL/path list.
     * @bodyParam image_file file Main product image file.
     * @bodyParam gallery_files[] file Gallery image files.
     * @bodyParam order integer Display order. Example: 1
     */
    public function store(Request $request): JsonResponse
    {
        $this->normalizeImagesInput($request);
        $this->normalizeImageMediaIdsInput($request);

        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255|unique:mer_products,slug',
            'description' => 'nullable|string|max:5000',
            'content' => 'nullable|string',
            'sku' => 'nullable|string|max:255|unique:mer_products,sku',
            'price' => 'required|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0|lt:price',
            'quantity' => 'nullable|integer|min:0',
            'status' => 'required|string|in:published,draft,pending',
            'is_featured' => 'nullable|boolean',
            'category_id' => 'nullable|integer|exists:mer_categories,id',
            'image' => 'nullable|string|max:500',
            'image_media_file_id' => 'nullable|integer',
            'image_media_file_ids' => 'nullable|array',
            'image_media_file_ids.*' => 'nullable|integer',
            'images' => 'nullable|array',
            'images.*' => 'nullable|string|max:500',
            'image_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:10240',
            'gallery_files.*' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:10240',
            'order' => 'nullable|integer|min:0',
        ]);

        $validated['slug'] = $validated['slug'] ?? Str::slug($validated['name']);
        $validated['slug'] = $this->makeUniqueSlug($validated['slug']);
        $validated['is_featured'] = $validated['is_featured'] ?? false;
        $validated['quantity'] = $validated['quantity'] ?? 0;
        $validated['order'] = $validated['order'] ?? 0;
        if ($this->productTableHasColumn('last_price_update_at')) {
            $validated['last_price_update_at'] = now();
        }

        $preparedMedia = $this->prepareImagePayload($request, $validated);
        $payload = $this->sanitizeProductPayload($preparedMedia['payload']);
        MerCategory::syncProductCategoryMirror($payload['category_id'] ?? null);

        $product = MerProduct::query()->create($payload);
        $this->syncProductMediaUsages($product, $preparedMedia['media']);
        $this->touchCacheVersion();

        MerProductActivityLog::log('created', (int) $product->id, 'Product created via API');

        return $this->apiSuccessResponse(
            new MerProductResource($product->load(['category', 'mediaUsages'])),
            'Product created successfully',
            201
        );
    }

    /**
     * PUT - Update
     *
     * @urlParam id integer required Product ID. Example: 80
     * @bodyParam image_file file Main product image file.
     * @bodyParam gallery_files[] file Gallery image files.
     */
    public function update(Request $request, string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid product ID', 400);
        }

        $product = MerProduct::query()->find((int) $id);

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        $this->normalizeImagesInput($request);
        $this->normalizeImageMediaIdsInput($request);

        $validated = $request->validate([
            'name' => 'sometimes|required|string|max:255',
            'slug' => 'nullable|string|max:255|unique:mer_products,slug,' . $id,
            'description' => 'nullable|string|max:5000',
            'content' => 'nullable|string',
            'sku' => 'nullable|string|max:255|unique:mer_products,sku,' . $id,
            'price' => 'sometimes|required|numeric|min:0',
            'sale_price' => 'nullable|numeric|min:0',
            'quantity' => 'nullable|integer|min:0',
            'status' => 'sometimes|required|string|in:published,draft,pending',
            'is_featured' => 'nullable|boolean',
            'category_id' => 'nullable|integer|exists:mer_categories,id',
            'image' => 'nullable|string|max:500',
            'image_media_file_id' => 'nullable|integer',
            'image_media_file_ids' => 'nullable|array',
            'image_media_file_ids.*' => 'nullable|integer',
            'images' => 'nullable|array',
            'images.*' => 'nullable|string|max:500',
            'image_file' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:10240',
            'gallery_files.*' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:10240',
            'order' => 'nullable|integer|min:0',
        ]);

        $targetPrice = array_key_exists('price', $validated) ? (float) $validated['price'] : (float) $product->price;
        $targetSalePrice = array_key_exists('sale_price', $validated) ? $validated['sale_price'] : $product->sale_price;

        if ($targetSalePrice !== null && (float) $targetSalePrice >= $targetPrice) {
            return $this->apiValidationErrorResponse([
                'sale_price' => ['Sale price must be less than regular price.'],
            ], 'Validation failed');
        }

        if (isset($validated['slug']) || isset($validated['name'])) {
            $slug = $validated['slug'] ?? Str::slug($validated['name'] ?? $product->name);
            $validated['slug'] = $this->makeUniqueSlug($slug, (int) $id);
        }

        $preparedMedia = $this->prepareImagePayload($request, $validated, $product);
        $payload = $this->sanitizeProductPayload($preparedMedia['payload']);

        if ($this->hasPriceChanged($product, $validated) && $this->productTableHasColumn('last_price_update_at')) {
            $payload['last_price_update_at'] = now();
        }

        MerCategory::syncProductCategoryMirror($payload['category_id'] ?? null);

        $product->update($payload);
        $this->syncProductMediaUsages($product->fresh(), $preparedMedia['media']);
        $this->touchCacheVersion();

        MerProductActivityLog::log('updated', (int) $product->id, 'Product updated via API');

        return $this->apiSuccessResponse(
            new MerProductResource($product->fresh(['category', 'mediaUsages'])),
            'Product updated successfully'
        );
    }

    /**
     * DELETE - Delete
     *
     * @urlParam id integer required Product ID. Example: 80
     */
    public function destroy(string $id): JsonResponse
    {
        if (! is_numeric($id)) {
            return $this->apiErrorResponse('Invalid product ID', 400);
        }

        $product = MerProduct::query()->find((int) $id);

        if (! $product) {
            return $this->apiNotFoundResponse('Product not found');
        }

        MerProductActivityLog::log('deleted', (int) $product->id, 'Product deleted via API');
        MerMediaUsage::query()
            ->forEntity(MerMediaUsage::ENTITY_MER_PRODUCT, (int) $product->id)
            ->delete();
        $product->delete();
        $this->touchCacheVersion();

        return $this->apiSuccessResponse(null, 'Product deleted successfully');
    }

    /**
     * @hideFromAPIDocumentation
     */
    public function indexLegacy(Request $request): JsonResponse
    {
        return $this->index($request);
    }

    /**
     * @hideFromAPIDocumentation
     */
    public function showLegacy(string $id): JsonResponse
    {
        return $this->show($id);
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

    /**
     * @hideFromAPIDocumentation
     */
    public function storeLegacy(Request $request): JsonResponse
    {
        return $this->store($request);
    }

    /**
     * @hideFromAPIDocumentation
     */
    public function updateLegacy(Request $request, string $id): JsonResponse
    {
        return $this->update($request, $id);
    }

    /**
     * @hideFromAPIDocumentation
     */
    public function destroyLegacy(string $id): JsonResponse
    {
        return $this->destroy($id);
    }

    protected function prepareImagePayload(Request $request, array $validated, ?MerProduct $product = null): array
    {
        $payload = $validated;

        $hasImageField = array_key_exists('image', $payload);
        $hasImagesField = array_key_exists('images', $payload);
        $hasMainMediaIdField = array_key_exists('image_media_file_id', $payload);
        $hasGalleryMediaIdsField = array_key_exists('image_media_file_ids', $payload);
        $hasMainUpload = $request->hasFile('image_file');
        $hasGalleryUpload = $request->hasFile('gallery_files');

        $shouldSyncMedia = $hasImageField
            || $hasImagesField
            || $hasMainMediaIdField
            || $hasGalleryMediaIdsField
            || $hasMainUpload
            || $hasGalleryUpload;

        $currentMainPath = MerProductImageHelper::normalizePath((string) ($product?->image ?? ''));
        $currentGalleryPaths = $this->normalizeImageList($product?->images ?? []);

        $mainPath = $hasImageField
            ? MerProductImageHelper::normalizePath((string) ($payload['image'] ?? ''))
            : $currentMainPath;
        $requestedMainMediaId = $hasMainMediaIdField
            ? $this->normalizeMediaFileId($payload['image_media_file_id'] ?? null)
            : null;
        $mainMediaId = $this->filterExistingMediaFileId($requestedMainMediaId);
        $galleryPaths = $hasImagesField
            ? $this->normalizeImageList($payload['images'] ?? [])
            : $currentGalleryPaths;
        $requestedGalleryMediaIds = $hasGalleryMediaIdsField
            ? $this->normalizeMediaFileIds($payload['image_media_file_ids'] ?? [])
            : [];
        $galleryMediaIds = $this->filterExistingMediaFileIds($requestedGalleryMediaIds);

        if ($hasMainMediaIdField && ! $requestedMainMediaId && ! $hasImageField && ! $hasMainUpload) {
            $mainPath = null;
        }

        if ($requestedMainMediaId && ! $hasMainUpload && ! $mainPath) {
            $resolvedMainPath = $this->resolveMediaPathsByItemIds([$requestedMainMediaId]);
            if ($resolvedMainPath !== []) {
                $mainPath = $resolvedMainPath[0];
            }
        }

        if ($hasGalleryMediaIdsField && $requestedGalleryMediaIds === [] && ! $hasImagesField && ! $hasGalleryUpload) {
            $galleryPaths = [];
        }

        if ($requestedGalleryMediaIds !== [] && ! $hasImagesField && ! $hasGalleryUpload) {
            $galleryPaths = $this->resolveMediaPathsByItemIds($requestedGalleryMediaIds);
        }

        foreach ($this->extractUploadedFiles($request, 'gallery_files') as $file) {
            $uploadedPath = $this->uploadProductMediaFile($file, 'gallery');
            $galleryPaths[] = MerProductImageHelper::normalizePath($uploadedPath);
        }

        if ($request->hasFile('image_file')) {
            $mainPath = MerProductImageHelper::normalizePath(
                $this->uploadProductMediaFile($request->file('image_file'), 'main')
            );
        }

        $galleryPaths = array_values(array_filter(array_unique(array_map(
            fn ($path): ?string => is_string($path) ? MerProductImageHelper::normalizePath($path) : null,
            $galleryPaths
        ))));

        if (! $hasImageField && ! $hasMainMediaIdField && ! $hasMainUpload && ! $mainPath && $galleryPaths !== []) {
            $mainPath = $galleryPaths[0];
        }

        unset($payload['image_media_file_ids']);

        if ($shouldSyncMedia) {
            $payload['image'] = $mainPath;
            $payload['image_media_file_id'] = $mainMediaId;
            $payload['images'] = $galleryPaths;
        }

        return [
            'payload' => $payload,
            'media' => [
                'should_sync' => $shouldSyncMedia,
                'main' => [
                    'media_file_id' => $mainMediaId,
                    'path' => $mainPath,
                ],
                'gallery_media_file_ids' => $galleryMediaIds,
                'gallery_paths' => $galleryPaths,
            ],
        ];
    }

    /**
     * @return array<int, UploadedFile>
     */
    protected function extractUploadedFiles(Request $request, string $field): array
    {
        if (! $request->hasFile($field)) {
            return [];
        }

        $files = $request->file($field);

        if ($files instanceof UploadedFile) {
            return [$files];
        }

        if (is_array($files)) {
            return array_values(array_filter($files, fn ($file): bool => $file instanceof UploadedFile));
        }

        return [];
    }

    protected function normalizeImageList(mixed $images): array
    {
        if (! is_array($images)) {
            return [];
        }

        return array_values(array_filter(array_map(
            fn ($path): ?string => is_string($path) ? MerProductImageHelper::normalizePath($path) : null,
            $images
        )));
    }

    protected function normalizeImagesInput(Request $request): void
    {
        if (! $request->exists('images')) {
            return;
        }

        $images = $request->input('images');

        if (is_array($images)) {
            $request->merge([
                'images' => $this->normalizeRawImageValues($images),
            ]);

            return;
        }

        if (is_string($images)) {
            $request->merge([
                'images' => $this->parseImagesFromString($images),
            ]);

            return;
        }

        if ($images === null) {
            return;
        }

        $request->merge(['images' => []]);
    }

    protected function normalizeImageMediaIdsInput(Request $request): void
    {
        if (! $request->exists('image_media_file_ids')) {
            return;
        }

        $mediaFileIds = $request->input('image_media_file_ids');

        if (is_array($mediaFileIds)) {
            $request->merge([
                'image_media_file_ids' => $this->normalizeMediaFileIds($mediaFileIds),
            ]);

            return;
        }

        if (is_string($mediaFileIds)) {
            $decoded = json_decode($mediaFileIds, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                $request->merge([
                    'image_media_file_ids' => $this->normalizeMediaFileIds($decoded),
                ]);

                return;
            }

            $parts = preg_split('/[\r\n,;]+/', trim($mediaFileIds)) ?: [];
            $request->merge([
                'image_media_file_ids' => $this->normalizeMediaFileIds($parts),
            ]);

            return;
        }

        if ($mediaFileIds === null) {
            return;
        }

        $request->merge(['image_media_file_ids' => []]);
    }

    protected function parseImagesFromString(string $raw): array
    {
        $normalized = trim($raw);

        if ($normalized === '') {
            return [];
        }

        $decoded = json_decode($normalized, true);

        if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
            if (array_is_list($decoded)) {
                return $this->normalizeRawImageValues($decoded);
            }

            if (isset($decoded['images']) && is_array($decoded['images'])) {
                return $this->normalizeRawImageValues($decoded['images']);
            }

            return $this->normalizeRawImageValues(array_values($decoded));
        }

        $parts = preg_split('/[\r\n,;]+/', $normalized) ?: [];

        return $this->normalizeRawImageValues($parts);
    }

    protected function normalizeRawImageValues(array $images): array
    {
        return array_values(array_filter(array_map(function ($path): ?string {
            if (! is_string($path)) {
                return null;
            }

            $trimmed = trim($path);

            return $trimmed !== '' ? $trimmed : null;
        }, $images)));
    }

    protected function normalizeMediaFileId(mixed $value): ?int
    {
        if ($value === null || $value === '') {
            return null;
        }

        $parsed = (int) $value;

        return $parsed > 0 ? $parsed : null;
    }

    protected function normalizeMediaFileIds(mixed $values): array
    {
        if (! is_array($values)) {
            return [];
        }

        return array_values(array_unique(array_filter(array_map(
            fn ($value): ?int => $this->normalizeMediaFileId($value),
            $values
        ))));
    }

    protected function filterExistingMediaFileId(?int $mediaFileId): ?int
    {
        if (! $mediaFileId) {
            return null;
        }

        return MediaFile::query()->whereKey($mediaFileId)->exists()
            ? $mediaFileId
            : null;
    }

    protected function filterExistingMediaFileIds(array $mediaFileIds): array
    {
        if ($mediaFileIds === []) {
            return [];
        }

        $normalizedIds = $this->normalizeMediaFileIds($mediaFileIds);

        if ($normalizedIds === []) {
            return [];
        }

        $existingIds = MediaFile::query()
            ->whereIn('id', $normalizedIds)
            ->pluck('id')
            ->map(fn ($id): int => (int) $id)
            ->all();

        if ($existingIds === []) {
            return [];
        }

        $lookup = array_fill_keys($existingIds, true);

        return array_values(array_filter(
            $normalizedIds,
            fn (int $id): bool => isset($lookup[$id])
        ));
    }

    protected function resolveMediaPathsByItemIds(array $itemIds): array
    {
        $normalizedIds = array_values(array_unique(array_filter(array_map(
            fn ($value): ?int => $this->normalizeMediaFileId($value),
            $itemIds
        ))));

        if ($normalizedIds === []) {
            return [];
        }

        $items = MerMediaAlbumItem::query()
            ->whereIn('id', $normalizedIds)
            ->orWhereIn('media_file_id', $normalizedIds)
            ->get(['id', 'media_file_id', 'path']);

        $pathsById = [];

        foreach ($items as $item) {
            $normalizedPath = MerProductImageHelper::normalizePath((string) ($item->path ?? ''));

            if (! $normalizedPath) {
                continue;
            }

            $pathsById[(int) $item->id] = $normalizedPath;

            if ($item->media_file_id) {
                $pathsById[(int) $item->media_file_id] = $normalizedPath;
            }
        }

        $orderedPaths = [];

        foreach ($normalizedIds as $id) {
            if (! isset($pathsById[$id])) {
                continue;
            }

            $orderedPaths[] = $pathsById[$id];
        }

        return array_values(array_unique($orderedPaths));
    }

    protected function uploadProductMediaFile(UploadedFile $file, string $scope): string
    {
        return MerMediaStorage::storeUploadedFile($file, sprintf('products/%s', $scope));
    }

    protected function syncProductMediaUsages(MerProduct $product, array $mediaPayload): void
    {
        if (! ($mediaPayload['should_sync'] ?? false)) {
            return;
        }

        $entityId = (int) $product->id;
        $createdBy = auth()->id();

        MerMediaUsage::query()
            ->forEntity(MerMediaUsage::ENTITY_MER_PRODUCT, $entityId)
            ->delete();

        $mainMediaId = $this->normalizeMediaFileId(data_get($mediaPayload, 'main.media_file_id'));
        $mainPath = MerProductImageHelper::normalizePath((string) (data_get($mediaPayload, 'main.path') ?? ''));

        if ($mainPath) {
            MerMediaUsage::query()->create([
                'entity_type' => MerMediaUsage::ENTITY_MER_PRODUCT,
                'entity_id' => $entityId,
                'usage_type' => MerMediaUsage::USAGE_MAIN,
                'media_file_id' => $mainMediaId,
                'path' => $mainPath,
                'position' => 0,
                'created_by' => $createdBy,
            ]);
        }

        $galleryMediaIds = $this->normalizeMediaFileIds($mediaPayload['gallery_media_file_ids'] ?? []);
        $galleryPaths = $this->normalizeImageList($mediaPayload['gallery_paths'] ?? []);
        $position = 0;

        foreach ($galleryPaths as $index => $path) {
            $normalizedPath = MerProductImageHelper::normalizePath($path);

            if (! $normalizedPath) {
                continue;
            }

            MerMediaUsage::query()->create([
                'entity_type' => MerMediaUsage::ENTITY_MER_PRODUCT,
                'entity_id' => $entityId,
                'usage_type' => MerMediaUsage::USAGE_GALLERY,
                'media_file_id' => $galleryMediaIds[$index] ?? null,
                'path' => $normalizedPath,
                'position' => $position++,
                'created_by' => $createdBy,
            ]);
        }
    }

    protected function hasPriceChanged(MerProduct $product, array $validated): bool
    {
        if (! array_key_exists('price', $validated) && ! array_key_exists('sale_price', $validated)) {
            return false;
        }

        $currentPrice = $this->normalizePriceValue($product->price);
        $nextPrice = array_key_exists('price', $validated)
            ? $this->normalizePriceValue($validated['price'])
            : $currentPrice;

        $currentSalePrice = $this->normalizePriceValue($product->sale_price);
        $nextSalePrice = array_key_exists('sale_price', $validated)
            ? $this->normalizePriceValue($validated['sale_price'])
            : $currentSalePrice;

        return $currentPrice !== $nextPrice || $currentSalePrice !== $nextSalePrice;
    }

    protected function sanitizeProductPayload(array $payload): array
    {
        $sanitized = [];

        foreach ($payload as $field => $value) {
            if (! is_string($field) || ! $this->productTableHasColumn($field)) {
                continue;
            }

            $sanitized[$field] = $value;
        }

        return $sanitized;
    }

    protected function productTableHasColumn(string $column): bool
    {
        static $cache = [];

        if (isset($cache[$column])) {
            return $cache[$column];
        }

        return $cache[$column] = Schema::hasColumn((new MerProduct())->getTable(), $column);
    }

    protected function normalizePriceValue(mixed $value): ?string
    {
        if ($value === null || $value === '') {
            return null;
        }

        return number_format((float) $value, 4, '.', '');
    }

    protected function buildIndexPayload(Request $request): array
    {
        $query = MerProduct::query()->with(['category', 'mediaUsages']);

        if ($request->filled('category_id')) {
            $query->where('category_id', (int) $request->input('category_id'));
        }

        if ($request->has('is_featured')) {
            $query->where('is_featured', $request->boolean('is_featured'));
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($request->filled('min_price')) {
            $query->where('price', '>=', $request->input('min_price'));
        }

        if ($request->filled('max_price')) {
            $query->where('price', '<=', $request->input('max_price'));
        }

        if ($request->has('in_stock')) {
            if ($request->boolean('in_stock')) {
                $query->where('quantity', '>', 0);
            } else {
                $query->where('quantity', '<=', 0);
            }
        }

        if ($q = trim((string) $request->input('q', ''))) {
            $query->where(function ($builder) use ($q): void {
                $builder
                    ->where('name', 'like', "%{$q}%")
                    ->orWhere('sku', 'like', "%{$q}%");
            });
        }

        $allowedSortFields = ['name', 'price', 'created_at', 'updated_at', 'quantity', 'order'];
        $sortBy = in_array($request->input('sort_by', 'created_at'), $allowedSortFields, true)
            ? $request->input('sort_by', 'created_at')
            : 'created_at';
        $sortOrder = strtolower((string) $request->input('sort_order', 'desc')) === 'asc' ? 'asc' : 'desc';

        $paginator = $query
            ->orderBy($sortBy, $sortOrder)
            ->paginate($this->resolvePerPage($request))
            ->appends($request->query());

        return [
            'items' => MerProductResource::collection($paginator->getCollection())->resolve(),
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
        try {
            Cache::forever(self::CACHE_VERSION_KEY, $this->cacheVersion() + 1);
        } catch (Throwable) {
            // Do not fail write APIs when cache backend is temporarily unavailable.
        }
    }

    protected function cacheTtlSeconds(): int
    {
        $ttl = (int) setting('mer_product_api_cache_ttl', self::DEFAULT_CACHE_TTL_SECONDS);

        return min(max($ttl, 30), 1800);
    }

    protected function rememberPayload(string $cacheKey, callable $resolver): mixed
    {
        try {
            return Cache::remember(
                $cacheKey,
                now()->addSeconds($this->cacheTtlSeconds()),
                $resolver
            );
        } catch (Throwable) {
            return $resolver();
        }
    }

    protected function makeUniqueSlug(string $slug, ?int $ignoreId = null): string
    {
        $baseSlug = $slug;
        $counter = 1;

        while (MerProduct::query()
            ->where('slug', $slug)
            ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $baseSlug . '-' . $counter++;
        }

        return $slug;
    }
}
