<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerFrontendPage;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductCategory;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\QueryException;
use Illuminate\Validation\ValidationException;

class FrontendPageSettingService
{
    protected ?array $definitions = null;

    public function getDefinitions(): array
    {
        if ($this->definitions !== null) {
            return $this->definitions;
        }

        $definitions = [
            $this->homeDefinition(),
            $this->contactDefinition(),
            $this->affiliateDefinition(),
            $this->eventDefinition(),
            $this->healthDefinition(),
            $this->blogDetailDefinition(),
            $this->categoryDefinition(),
            $this->categoryGridDefinition(),
            $this->productDetailDefinition(),
            $this->loginDefinition(),
            $this->signupDefinition(),
            $this->forgotPasswordDefinition(),
            $this->cartDefinition(),
            $this->cartProcessingDefinition(),
            $this->cartSummaryDefinition(),
            $this->chooseDayDefinition(),
            $this->paymentDefinition(),
            $this->paymentQrDefinition(),
            $this->processingDefinition(),
            $this->paymentSuccessDefinition(),
            $this->paymentFailedDefinition(),
        ];

        return $this->definitions = collect($definitions)
            ->mapWithKeys(fn (array $definition): array => [$definition['page_key'] => $this->finalizeDefinition($definition)])
            ->all();
    }

    public function getDefinition(string $pageKey): array
    {
        $definition = $this->getDefinitions()[$pageKey] ?? null;

        if (! $definition) {
            throw ValidationException::withMessages([
                'page' => ['Page configuration definition not found.'],
            ]);
        }

        return $definition;
    }

    public function getDashboardData(?string $selectedPageKey = null, ?string $group = null): array
    {
        $pages = $this->getAdminPages($group);
        $selectedPageKey = $selectedPageKey ?: ($pages->first()['page_key'] ?? 'home');
        $selectedPage = $pages->firstWhere('page_key', $selectedPageKey) ?: $pages->first();

        $groups = $pages
            ->groupBy('group_key')
            ->map(fn (Collection $items, string $groupKey): array => [
                'group_key' => $groupKey,
                'group_name' => $items->first()['group_name'],
                'count' => $items->count(),
            ])
            ->values()
            ->all();

        return [
            'pages' => $pages,
            'groups' => $groups,
            'selected_page' => $selectedPage,
            'metrics' => [
                'total_pages' => $pages->count(),
                'published_pages' => $pages->where('status', 'published')->count(),
                'groups' => count($groups),
                'api_endpoints' => $pages->sum(fn (array $page): int => count($page['api_endpoints'] ?? [])),
            ],
        ];
    }

    public function getAdminPages(?string $group = null): Collection
    {
        $this->ensurePagesExist();

        $definitions = collect($this->getDefinitions())
            ->sortBy(fn (array $definition): array => [$definition['sort_order'], $definition['name']]);

        if ($this->hasTable()) {
            $records = MerFrontendPage::query()->get()->keyBy('page_key');

            return $definitions
                ->filter(fn (array $definition): bool => ! $group || $definition['group_key'] === $group)
                ->map(fn (array $definition): array => $this->hydratePagePayload(
                    $definition,
                    $records->get($definition['page_key']),
                    true
                ))
                ->values();
        }

        return $definitions
            ->filter(fn (array $definition): bool => ! $group || $definition['group_key'] === $group)
            ->map(fn (array $definition): array => $this->hydratePagePayload($definition, null, true))
            ->values();
    }

    public function paginatePages(int $page = 1, int $perPage = 20, ?string $group = null, ?string $status = null, ?string $keyword = null): LengthAwarePaginator
    {
        $this->ensurePagesExist();
        $perPage = max(1, min(100, $perPage));

        if (! $this->hasTable()) {
            $items = $this->getAdminPages($group)
                ->filter(function (array $item) use ($status, $keyword): bool {
                    if ($status && $item['status'] !== $status) {
                        return false;
                    }

                    if ($keyword) {
                        $needle = mb_strtolower(trim($keyword));
                        $haystack = mb_strtolower(sprintf(
                            '%s %s %s',
                            $item['name'],
                            $item['description'] ?? '',
                            $item['route_path'] ?? ''
                        ));

                        return str_contains($haystack, $needle);
                    }

                    return true;
                })
                ->values();

            $total = $items->count();
            $slice = $items->forPage($page, $perPage)->values();

            return new LengthAwarePaginator($slice, $total, $perPage, $page);
        }

        $query = MerFrontendPage::query()->orderBy('sort_order')->orderBy('name');

        if ($group) {
            $query->where('group_key', $group);
        }

        if ($status) {
            $query->where('status', $status);
        }

        if ($keyword = trim((string) $keyword)) {
            $like = '%' . $keyword . '%';
            $query->where(function ($builder) use ($like): void {
                $builder
                    ->where('name', 'LIKE', $like)
                    ->orWhere('page_key', 'LIKE', $like)
                    ->orWhere('route_path', 'LIKE', $like)
                    ->orWhere('notes', 'LIKE', $like);
            });
        }

        $paginator = $query->paginate($perPage, ['*'], 'page', $page);
        $records = collect($paginator->items())->keyBy('page_key');

        $items = $records
            ->map(fn (MerFrontendPage $record): array => $this->getPagePayload($record->page_key, false))
            ->values();

        return new LengthAwarePaginator(
            $items,
            $paginator->total(),
            $paginator->perPage(),
            $paginator->currentPage(),
            ['path' => $paginator->path(), 'query' => request()?->query() ?? []]
        );
    }

    public function getPagePayload(string $pageKey, bool $withSchema = true): array
    {
        $definition = $this->getDefinition($pageKey);
        $record = $this->findPageRecord($pageKey);

        return $this->hydratePagePayload($definition, $record, $withSchema);
    }

    public function resolvePageKey(string $pageIdentifier): string
    {
        $candidate = trim($pageIdentifier);

        if ($candidate === '') {
            throw ValidationException::withMessages([
                'page' => ['Page configuration definition not found.'],
            ]);
        }

        if (isset($this->getDefinitions()[$candidate])) {
            return $candidate;
        }

        if (! ctype_digit($candidate) || ! $this->hasTable()) {
            throw ValidationException::withMessages([
                'page' => ['Page configuration definition not found.'],
            ]);
        }

        $this->ensurePagesExist();

        $record = MerFrontendPage::query()->find((int) $candidate);
        $resolved = $record?->page_key;

        if ($resolved && isset($this->getDefinitions()[$resolved])) {
            return $resolved;
        }

        throw ValidationException::withMessages([
            'page' => ['Page configuration definition not found.'],
        ]);
    }

    public function formatRouteMapItem(array $page): array
    {
        return [
            'page_key' => $page['page_key'],
            'name' => $page['name'],
            'description' => $page['description'],
            'group_key' => $page['group_key'],
            'group_name' => $page['group_name'],
            'status' => $page['status'],
            'route_path' => $page['route_path'],
            'route_params' => $page['route_params'] ?? $this->extractRouteParams((string) $page['route_path']),
            'route_example_path' => $page['route_example_path'] ?? (string) $page['route_path'],
            'frontend_url' => $page['frontend_url'] ?? $this->absoluteUrl((string) $page['route_path']),
            'frontend_example_url' => $page['frontend_example_url'] ?? $this->absoluteUrl((string) ($page['route_example_path'] ?? $page['route_path'])),
            'api_endpoints' => $page['api_endpoints'] ?? [],
            'api_examples' => $page['api_examples'] ?? [],
        ];
    }

    public function getPageConfig(string $pageKey): array
    {
        return $this->getPagePayload($pageKey, false)['config'];
    }

    public function getPageMeta(string $pageKey): array
    {
        return $this->getPagePayload($pageKey, false)['meta'];
    }

    public function findPageRecord(string $pageKey): ?MerFrontendPage
    {
        if (! $this->hasTable()) {
            return null;
        }

        $this->ensurePagesExist();

        return MerFrontendPage::query()->where('page_key', $pageKey)->first();
    }

    public function buildValidationRules(string $pageKey): array
    {
        $definition = $this->getDefinition($pageKey);
        $rules = [
            'status' => ['required', 'string', 'in:published,draft,pending'],
            'notes' => ['nullable', 'string', 'max:4000'],
            'config' => ['nullable', 'array'],
            'meta' => ['nullable', 'array'],
        ];

        foreach ($definition['fields'] as $field) {
            $prefix = sprintf('%s.%s', $field['container'], $field['key']);
            $rules[$prefix] = $field['rules'];

            if (($field['type'] ?? 'text') === 'multiselect') {
                $rules[$prefix . '.*'] = $field['item_rules'] ?? ['integer'];
            }
        }

        return $rules;
    }

    public function updatePageFromPayload(string $pageKey, array $validated, array $rawInput = [], ?int $userId = null): MerFrontendPage
    {
        $definition = $this->getDefinition($pageKey);
        $defaults = $definition['defaults'];
        $record = $this->findPageRecord($pageKey);

        $config = $defaults['config'] ?? [];
        foreach ($definition['fields'] as $field) {
            if ($field['container'] !== 'config') {
                continue;
            }

            $config[$field['key']] = $this->extractNormalizedValue($field, $validated, $rawInput);
        }

        $meta = $defaults['meta'] ?? [];
        foreach ($definition['fields'] as $field) {
            if ($field['container'] !== 'meta') {
                continue;
            }

            $meta[$field['key']] = $this->extractNormalizedValue($field, $validated, $rawInput);
        }

        return $this->persistPage($definition, [
            'status' => (string) ($validated['status'] ?? ($record?->status ?: ($defaults['status'] ?? 'published'))),
            'notes' => $this->normalizeString($validated['notes'] ?? null),
            'config' => $config,
            'meta' => $meta,
        ], $userId, $record);
    }

    public function syncHomeLegacySettings(array $legacySettings): void
    {
        $mapped = [
            'hero_title' => $legacySettings['mer_frontend_home_hero_title'] ?? null,
            'hero_subtitle' => $legacySettings['mer_frontend_home_hero_subtitle'] ?? null,
            'hero_description' => $legacySettings['mer_frontend_home_hero_description'] ?? null,
            'hero_background_image' => $legacySettings['mer_frontend_home_hero_background_image'] ?? null,
            'hero_button_label' => $legacySettings['mer_frontend_home_hero_button_label'] ?? null,
            'hero_button_url' => $legacySettings['mer_frontend_home_hero_button_url'] ?? null,
            'featured_product_section_title' => $legacySettings['mer_frontend_home_featured_product_section_title'] ?? null,
            'featured_product_ids' => $legacySettings['mer_frontend_home_featured_product_ids'] ?? null,
            'featured_product_count' => $legacySettings['mer_frontend_home_featured_product_count'] ?? null,
            'featured_product_category_id' => $legacySettings['mer_frontend_home_featured_product_category_id'] ?? null,
            'featured_product_position' => $legacySettings['mer_frontend_home_featured_product_position'] ?? null,
            'featured_post_section_title' => $legacySettings['mer_frontend_home_featured_post_section_title'] ?? null,
            'featured_post_ids' => $legacySettings['mer_frontend_home_featured_post_ids'] ?? null,
            'featured_post_count' => $legacySettings['mer_frontend_home_featured_post_count'] ?? null,
            'featured_post_group' => $legacySettings['mer_frontend_home_featured_post_group'] ?? null,
            'featured_post_position' => $legacySettings['mer_frontend_home_featured_post_position'] ?? null,
            'experts_title' => $legacySettings['mer_frontend_home_experts_title'] ?? null,
            'experts_subtitle' => $legacySettings['mer_frontend_home_experts_subtitle'] ?? null,
            'experts_description' => $legacySettings['mer_frontend_home_experts_description'] ?? null,
            'more_expert_title' => $legacySettings['mer_frontend_home_more_expert_title'] ?? null,
            'more_expert_description' => $legacySettings['mer_frontend_home_more_expert_description'] ?? null,
            'forest_title' => $legacySettings['mer_frontend_home_forest_title'] ?? null,
            'forest_description' => $legacySettings['mer_frontend_home_forest_description'] ?? null,
            'forest_button_label' => $legacySettings['mer_frontend_home_forest_button_label'] ?? null,
            'forest_button_url' => $legacySettings['mer_frontend_home_forest_button_url'] ?? null,
            'contact_title' => $legacySettings['mer_frontend_home_contact_title'] ?? null,
            'contact_email' => $legacySettings['mer_frontend_home_contact_email'] ?? null,
            'contact_phone' => $legacySettings['mer_frontend_home_contact_phone'] ?? null,
            'contact_address' => $legacySettings['mer_frontend_home_contact_address'] ?? null,
            'contact_map_latitude' => $legacySettings['mer_frontend_home_contact_map_latitude'] ?? null,
            'contact_map_longitude' => $legacySettings['mer_frontend_home_contact_map_longitude'] ?? null,
            'footer_title' => $legacySettings['mer_frontend_home_footer_title'] ?? null,
            'footer_address' => $legacySettings['mer_frontend_home_footer_address'] ?? null,
            'footer_phone' => $legacySettings['mer_frontend_home_footer_phone'] ?? null,
            'footer_email' => $legacySettings['mer_frontend_home_footer_email'] ?? null,
            'footer_tax_code' => $legacySettings['mer_frontend_home_footer_tax_code'] ?? null,
            'footer_business_hours' => $legacySettings['mer_frontend_home_footer_business_hours'] ?? null,
            'footer_place_register' => $legacySettings['mer_frontend_home_footer_place_register'] ?? null,
            'cache_ttl' => $legacySettings['mer_frontend_home_data_cache_ttl'] ?? null,
            'internal_notes' => $legacySettings['mer_notes'] ?? null,
        ];

        $this->mergePageValues('home', array_filter($mapped, fn ($value): bool => $value !== null));
    }

    public function syncContactLegacySettings(array $legacySettings): void
    {
        $mapped = [
            'page_title' => $legacySettings['mer_frontend_contact_page_title'] ?? null,
            'address' => $legacySettings['mer_frontend_contact_page_address'] ?? null,
            'email' => $legacySettings['mer_frontend_contact_page_email'] ?? null,
            'phone' => $legacySettings['mer_frontend_contact_page_phone'] ?? null,
            'map_latitude' => $legacySettings['mer_frontend_contact_page_map_latitude'] ?? null,
            'map_longitude' => $legacySettings['mer_frontend_contact_page_map_longitude'] ?? null,
            'map_embed_url' => $legacySettings['mer_frontend_contact_page_map_embed_url'] ?? null,
        ];

        $this->mergePageValues('contact', array_filter($mapped, fn ($value): bool => $value !== null));
    }

    public function getPreviewPath(string $pageKey): ?string
    {
        $definition = $this->getDefinition($pageKey);
        $previewImage = $definition['preview_image'] ?? null;

        if (! $previewImage) {
            return null;
        }

        $path = dirname(base_path(), 2) . '/docs/picMer/' . $previewImage;

        return is_file($path) ? $path : null;
    }

    protected function ensurePagesExist(): void
    {
        if (! $this->hasTable()) {
            return;
        }

        foreach ($this->getDefinitions() as $definition) {
            $attributes = [
                'page_key' => $definition['page_key'],
            ];

            $values = [
                'group_key' => $definition['group_key'],
                'name' => $definition['name'],
                'route_path' => $definition['route_path'],
                'sort_order' => $definition['sort_order'],
                'preview_image' => $definition['preview_image'],
            ];

            $record = MerFrontendPage::query()->where($attributes)->first();

            if (! $record) {
                try {
                    MerFrontendPage::query()->create(array_merge($attributes, $values, [
                        'status' => $definition['defaults']['status'] ?? 'published',
                        'config' => $definition['defaults']['config'] ?? [],
                        'meta' => $definition['defaults']['meta'] ?? [],
                        'notes' => $definition['defaults']['notes'] ?? null,
                    ]));

                    continue;
                } catch (QueryException $exception) {
                    if (! str_contains($exception->getMessage(), 'Duplicate entry')) {
                        throw $exception;
                    }

                    $record = MerFrontendPage::query()->where($attributes)->first();
                }
            }

            if (! $record) {
                continue;
            }

            $record->fill(array_merge($values, [
                'status' => $record->status ?: ($definition['defaults']['status'] ?? 'published'),
            ]));

            if (! $record->config) {
                $record->config = $definition['defaults']['config'] ?? [];
            }

            if (! $record->meta) {
                $record->meta = $definition['defaults']['meta'] ?? [];
            }

            if (! $record->notes) {
                $record->notes = $definition['defaults']['notes'] ?? null;
            }

            $record->save();
        }
    }

    protected function persistPage(array $definition, array $payload, ?int $userId = null, ?MerFrontendPage $record = null): MerFrontendPage
    {
        if (! $this->hasTable()) {
            throw ValidationException::withMessages([
                'page' => ['Frontend page table has not been migrated yet.'],
            ]);
        }

        $record ??= MerFrontendPage::query()->firstOrNew([
            'page_key' => $definition['page_key'],
        ]);

        $record->fill([
            'group_key' => $definition['group_key'],
            'name' => $definition['name'],
            'route_path' => $definition['route_path'],
            'status' => $payload['status'],
            'sort_order' => $definition['sort_order'],
            'preview_image' => $definition['preview_image'],
            'notes' => $payload['notes'],
            'config' => $payload['config'],
            'meta' => $payload['meta'],
            'updated_by' => $userId,
        ]);

        if (! $record->exists) {
            $record->created_by = $userId;
        }

        $record->save();

        return $record->refresh();
    }

    protected function mergePageValues(string $pageKey, array $values, array $metaValues = []): void
    {
        if (! $this->hasTable()) {
            return;
        }

        $definition = $this->getDefinition($pageKey);
        $record = $this->findPageRecord($pageKey);
        $config = $record?->config ?? ($definition['defaults']['config'] ?? []);
        $meta = $record?->meta ?? ($definition['defaults']['meta'] ?? []);

        foreach ($definition['fields'] as $field) {
            if ($field['container'] === 'config' && array_key_exists($field['key'], $values)) {
                $config[$field['key']] = $this->castForStorage($field, $values[$field['key']]);
            }

            if ($field['container'] === 'meta' && array_key_exists($field['key'], $metaValues)) {
                $meta[$field['key']] = $this->castForStorage($field, $metaValues[$field['key']]);
            }
        }

        $this->persistPage($definition, [
            'status' => $record?->status ?: ($definition['defaults']['status'] ?? 'published'),
            'notes' => $record?->notes,
            'config' => $config,
            'meta' => $meta,
        ], null, $record);
    }

    protected function hydratePagePayload(array $definition, ?MerFrontendPage $record, bool $withSchema): array
    {
        $config = array_replace($definition['defaults']['config'] ?? [], $record?->config ?? []);
        $meta = array_replace($definition['defaults']['meta'] ?? [], $record?->meta ?? []);
        $apiEndpoints = $this->normalizeApiEndpoints($definition);
        $routeExamplePath = $this->resolveRouteExamplePath($definition);

        $payload = [
            'id' => $record?->id,
            'page_key' => $definition['page_key'],
            'pageKey' => $definition['page_key'],
            'name' => $definition['name'],
            'title' => $definition['name'],
            'short_name' => $definition['short_name'],
            'description' => $definition['description'],
            'group_key' => $definition['group_key'],
            'groupKey' => $definition['group_key'],
            'group_name' => $definition['group_name'],
            'route_path' => $definition['route_path'],
            'route' => $definition['route_path'],
            'path' => $definition['route_path'],
            'route_params' => $this->extractRouteParams($definition['route_path']),
            'route_example_path' => $routeExamplePath,
            'frontend_url' => $this->absoluteUrl($definition['route_path']),
            'frontend_example_url' => $this->absoluteUrl($routeExamplePath),
            'status' => $record?->status ?: ($definition['defaults']['status'] ?? 'published'),
            'sort_order' => $definition['sort_order'],
            'preview_image' => $definition['preview_image'],
            'preview_url' => $definition['preview_image'] ? route('mer.pages.preview', ['pageKey' => $definition['page_key']]) : null,
            'notes' => $record?->notes ?: ($definition['defaults']['notes'] ?? ''),
            'config' => $config,
            'meta' => $meta,
            'keywords_text' => implode(', ', array_filter((array) ($meta['keywords'] ?? []))),
            'api_endpoints' => $apiEndpoints,
            'api_examples' => collect($apiEndpoints)
                ->pluck('example_url')
                ->filter()
                ->unique()
                ->values()
                ->all(),
            'references' => $this->resolveReferences($config),
            'updated_at' => $record?->updated_at?->toIso8601String(),
            'updated_at_human' => $record?->updated_at?->diffForHumans(),
        ];

        if ($withSchema) {
            $payload['tabs'] = $definition['tabs'];
            $payload['fields'] = collect($definition['fields'])
                ->map(function (array $field): array {
                    if (($field['type'] ?? null) === 'select') {
                        $field['options'] = $this->resolveFieldOptions($field);
                    }

                    if (($field['type'] ?? null) === 'multiselect') {
                        $field['options'] = $this->resolveFieldOptions($field);
                    }

                    return $field;
                })
                ->all();
        }

        return $payload;
    }

    protected function normalizeApiEndpoints(array $definition): array
    {
        return collect($definition['api_endpoints'] ?? [])
            ->map(function (array $endpoint): array {
                $pattern = (string) ($endpoint['endpoint'] ?? '');
                $example = (string) ($endpoint['example_endpoint'] ?? $pattern);

                return array_merge($endpoint, [
                    'url' => $this->absoluteUrl($pattern),
                    'example_url' => $this->absoluteUrl($example),
                ]);
            })
            ->all();
    }

    protected function absoluteUrl(string $path): string
    {
        $normalized = trim($path);

        if ($normalized === '') {
            return '';
        }

        if (str_starts_with($normalized, 'http://') || str_starts_with($normalized, 'https://')) {
            return $normalized;
        }

        $baseUrl = rtrim((string) config('app.url', url('/')), '/');

        return $baseUrl . '/' . ltrim($normalized, '/');
    }

    protected function resolveRouteExamplePath(array $definition): string
    {
        $routeExamplePath = trim((string) ($definition['route_example_path'] ?? ''));

        return $routeExamplePath !== '' ? $routeExamplePath : (string) $definition['route_path'];
    }

    protected function extractRouteParams(string $routePath): array
    {
        preg_match_all('/\{([^}]+)\}/', $routePath, $matches);

        return collect($matches[1] ?? [])
            ->map(fn ($parameter): string => trim((string) $parameter))
            ->filter()
            ->values()
            ->all();
    }

    protected function resolveReferences(array $config): array
    {
        return [
            'products' => $this->resolveProductReferences($config),
            'product_categories' => $this->resolveProductCategoryReferences($config),
            'posts' => $this->resolvePostReferences($config),
            'blog_categories' => $this->resolveBlogCategoryReferences($config),
        ];
    }

    protected function resolveProductReferences(array $config): array
    {
        $ids = collect([
            ...Arr::wrap($config['featured_product_ids'] ?? []),
            ...Arr::wrap($config['product_ids'] ?? []),
            ...Arr::wrap($config['related_product_ids'] ?? []),
        ])
            ->filter(fn ($id): bool => is_numeric($id))
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        $products = MerProduct::query()
            ->whereIn('id', $ids->all())
            ->get(['id', 'name', 'slug', 'price', 'sale_price', 'image', 'status'])
            ->keyBy('id');

        return $ids
            ->map(function (int $id) use ($products): ?array {
                $product = $products->get($id);

                if (! $product) {
                    return null;
                }

                return [
                    'id' => (int) $product->id,
                    'name' => (string) $product->name,
                    'slug' => (string) ($product->slug ?? ''),
                    'price' => (float) $product->price,
                    'sale_price' => $product->sale_price !== null ? (float) $product->sale_price : null,
                    'image' => (string) ($product->image ?? ''),
                    'status' => (string) ($product->status ?? ''),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function resolveProductCategoryReferences(array $config): array
    {
        $ids = collect([
            ...Arr::wrap($config['product_category_ids'] ?? []),
            ...Arr::wrap($config['featured_category_ids'] ?? []),
            $config['featured_product_category_id'] ?? null,
        ])
            ->filter(fn ($id): bool => is_numeric($id))
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        $categories = MerProductCategory::query()
            ->whereIn('id', $ids->all())
            ->get(['id', 'name', 'slug', 'status'])
            ->keyBy('id');

        return $ids
            ->map(function (int $id) use ($categories): ?array {
                $category = $categories->get($id);

                if (! $category) {
                    return null;
                }

                return [
                    'id' => (int) $category->id,
                    'name' => (string) $category->name,
                    'slug' => (string) ($category->slug ?? ''),
                    'status' => (string) ($category->status ?? ''),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function resolvePostReferences(array $config): array
    {
        $ids = collect([
            ...Arr::wrap($config['post_ids'] ?? []),
            ...Arr::wrap($config['featured_post_ids'] ?? []),
            ...Arr::wrap($config['related_post_ids'] ?? []),
        ])
            ->filter(fn ($id): bool => is_numeric($id))
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        $posts = MerBlogPost::query()
            ->whereIn('id', $ids->all())
            ->get(['id', 'title', 'slug', 'thumbnail', 'published_at', 'status'])
            ->keyBy('id');

        return $ids
            ->map(function (int $id) use ($posts): ?array {
                $post = $posts->get($id);

                if (! $post) {
                    return null;
                }

                return [
                    'id' => (int) $post->id,
                    'title' => (string) $post->title,
                    'slug' => (string) ($post->slug ?? ''),
                    'thumbnail' => (string) ($post->thumbnail ?? ''),
                    'published_at' => $post->published_at?->toIso8601String(),
                    'status' => (string) ($post->status ?? ''),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function resolveBlogCategoryReferences(array $config): array
    {
        $ids = collect(Arr::wrap($config['blog_category_ids'] ?? []))
            ->filter(fn ($id): bool => is_numeric($id))
            ->map(fn ($id): int => (int) $id)
            ->unique()
            ->values();

        if ($ids->isEmpty()) {
            return [];
        }

        $categories = MerBlogCategory::query()
            ->whereIn('id', $ids->all())
            ->get(['id', 'name', 'slug', 'status'])
            ->keyBy('id');

        return $ids
            ->map(function (int $id) use ($categories): ?array {
                $category = $categories->get($id);

                if (! $category) {
                    return null;
                }

                return [
                    'id' => (int) $category->id,
                    'name' => (string) $category->name,
                    'slug' => (string) ($category->slug ?? ''),
                    'status' => (string) ($category->status ?? ''),
                ];
            })
            ->filter()
            ->values()
            ->all();
    }

    protected function resolveFieldOptions(array $field): array
    {
        if (! empty($field['options'])) {
            return $field['options'];
        }

        return match ($field['source'] ?? null) {
            'products' => MerProduct::query()
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name', 'sku'])
                ->mapWithKeys(fn (MerProduct $product): array => [
                    $product->id => trim(sprintf('#%s %s %s', $product->id, $product->name, $product->sku ? '(' . $product->sku . ')' : '')),
                ])
                ->all(),
            'product_categories' => MerProductCategory::query()
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name'])
                ->mapWithKeys(fn (MerProductCategory $category): array => [$category->id => $category->name])
                ->all(),
            'blog_posts' => MerBlogPost::query()
                ->orderByDesc('published_at')
                ->limit(200)
                ->get(['id', 'title'])
                ->mapWithKeys(fn (MerBlogPost $post): array => [$post->id => '#' . $post->id . ' ' . $post->title])
                ->all(),
            'blog_categories' => MerBlogCategory::query()
                ->orderBy('name')
                ->limit(200)
                ->get(['id', 'name'])
                ->mapWithKeys(fn (MerBlogCategory $category): array => [$category->id => $category->name])
                ->all(),
            default => [],
        };
    }

    protected function extractNormalizedValue(array $field, array $validated, array $rawInput): mixed
    {
        $validatedValue = Arr::get($validated, sprintf('%s.%s', $field['container'], $field['key']));
        $rawValue = Arr::get($rawInput, sprintf('%s.%s', $field['container'], $field['key']));

        return $this->castForStorage($field, $validatedValue ?? $rawValue);
    }

    protected function castForStorage(array $field, mixed $value): mixed
    {
        $type = $field['type'] ?? 'text';

        return match ($type) {
            'number' => $this->castNumberValue($field, $value),
            'checkbox' => $this->castBooleanValue($value),
            'multiselect' => $this->castArrayValue($field, $value),
            'tags' => $this->castTagsValue($value),
            default => $this->normalizeString($value),
        };
    }

    protected function castNumberValue(array $field, mixed $value): int|float|null
    {
        if ($value === null || $value === '') {
            return null;
        }

        $step = (string) ($field['step'] ?? '1');

        return str_contains($step, '.') ? (float) $value : (int) $value;
    }

    protected function castBooleanValue(mixed $value): bool
    {
        if (is_bool($value)) {
            return $value;
        }

        if (is_numeric($value)) {
            return (bool) $value;
        }

        $value = strtolower(trim((string) $value));

        return in_array($value, ['1', 'true', 'yes', 'on'], true);
    }

    protected function castArrayValue(array $field, mixed $value): array
    {
        $values = Arr::wrap($value);
        $castItems = $field['cast_items'] ?? 'string';

        return collect($values)
            ->filter(fn ($item): bool => $item !== null && $item !== '')
            ->map(function ($item) use ($castItems): string|int {
                return $castItems === 'int' ? (int) $item : trim((string) $item);
            })
            ->unique()
            ->values()
            ->all();
    }

    protected function castTagsValue(mixed $value): array
    {
        if (is_array($value)) {
            return collect($value)
                ->map(fn ($item): string => trim((string) $item))
                ->filter()
                ->unique()
                ->values()
                ->all();
        }

        return collect(preg_split('/[\r\n,]+/', (string) $value) ?: [])
            ->map(fn ($item): string => trim((string) $item))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    protected function normalizeString(mixed $value): ?string
    {
        if ($value === null) {
            return null;
        }

        $value = trim((string) $value);

        return $value === '' ? null : $value;
    }

    protected function hasTable(): bool
    {
        return Schema::hasTable('mer_frontend_pages');
    }

    protected function finalizeDefinition(array $definition): array
    {
        $definition['tabs'] = $definition['tabs'] ?? $this->defaultTabs();
        $definition['route_example_path'] = $definition['route_example_path'] ?? $definition['route_path'];
        $definition['defaults']['meta'] = array_replace([
            'title' => $definition['name'],
            'description' => $definition['description'],
            'keywords' => [],
        ], $definition['defaults']['meta'] ?? []);

        return $definition;
    }

    protected function defaultTabs(): array
    {
        return [
            ['id' => 'overview', 'label' => 'Overview'],
            ['id' => 'content', 'label' => 'Content'],
            ['id' => 'data', 'label' => 'Data Source'],
            ['id' => 'seo', 'label' => 'SEO'],
        ];
    }

    protected function defaultSeoFields(): array
    {
        return [
            $this->metaField('title', 'Meta title', 'text', 'seo', ['rules' => ['nullable', 'string', 'max:255']]),
            $this->metaField('description', 'Meta description', 'textarea', 'seo', ['rules' => ['nullable', 'string', 'max:2000'], 'rows' => 3]),
            $this->metaField('keywords', 'Meta keywords', 'tags', 'seo', ['rules' => ['nullable', 'string', 'max:500'], 'placeholder' => 'organic, mer, health']),
        ];
    }

    protected function configField(string $key, string $label, string $type = 'text', string $tab = 'content', array $extra = []): array
    {
        return array_replace([
            'container' => 'config',
            'key' => $key,
            'label' => $label,
            'type' => $type,
            'tab' => $tab,
            'help' => null,
            'placeholder' => null,
            'rows' => 3,
            'col' => 'col-md-6',
            'rules' => ['nullable', 'string', 'max:255'],
            'options' => [],
            'source' => null,
            'cast_items' => 'string',
            'item_rules' => ['integer'],
        ], $extra);
    }

    protected function metaField(string $key, string $label, string $type = 'text', string $tab = 'seo', array $extra = []): array
    {
        return array_replace($this->configField($key, $label, $type, $tab, $extra), [
            'container' => 'meta',
        ]);
    }

    protected function staticSelectOptions(): array
    {
        return [
            'positions' => [
                'hero' => 'Hero',
                'top' => 'Top',
                'middle' => 'Middle',
                'sidebar' => 'Sidebar',
                'bottom' => 'Bottom',
                'footer' => 'Footer',
            ],
            'layouts' => [
                'stack' => 'Stack',
                'grid' => 'Grid',
                'split' => 'Split',
                'immersive' => 'Immersive',
            ],
            'content_groups' => [
                'all' => 'All',
                'event' => 'Event',
                'health' => 'Health',
                'product' => 'Product',
                'checkout' => 'Checkout',
            ],
        ];
    }

    protected function homeDefinition(): array
    {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => 'home',
            'name' => 'Home Page',
            'short_name' => 'Home',
            'description' => 'Trang điều phối chính cho frontend-public: hero, section sản phẩm, bài viết, contact và footer.',
            'group_key' => 'company',
            'group_name' => 'Brand & Company',
            'route_path' => '/',
            'sort_order' => 10,
            'preview_image' => null,
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/home-data',
                    'label' => 'Legacy home payload',
                    'example_endpoint' => '/api/v1/mer/home-data?sections=heroSection,featuredProductsSection,featuredPostsSection,contactSection,menuFooter',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/home',
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/home?with_schema=1',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'notes' => 'Trang home gom hero, section sản phẩm, bài viết nổi bật và footer.',
                'config' => [
                    'hero_title' => 'MER BIO',
                    'hero_subtitle' => 'Hợp chất tự nhiên - chăm sóc sức khỏe chủ động',
                    'hero_description' => 'Mua sắm ngay hôm nay và nhận ưu đãi đặc biệt',
                    'hero_background_image' => '/images/hero/hero-banner.jpg',
                    'hero_button_label' => 'Mua ngay',
                    'hero_button_url' => '/products',
                    'experts_title' => 'Sứ mệnh và giá trị cốt lõi',
                    'experts_subtitle' => 'Đồng hành cùng cộng đồng',
                    'experts_description' => 'Hệ thống nội dung giới thiệu chuyên gia và giá trị cốt lõi.',
                    'more_expert_title' => 'Được nghiên cứu bởi chuyên gia',
                    'more_expert_description' => 'Mỗi sản phẩm đều được nghiên cứu - thử nghiệm bởi chuyên gia.',
                    'featured_product_section_title' => 'Sản phẩm nổi bật',
                    'featured_product_ids' => [],
                    'featured_product_count' => 6,
                    'featured_product_category_id' => null,
                    'featured_product_position' => 'middle',
                    'featured_post_section_title' => 'Bài viết nổi bật',
                    'featured_post_ids' => [],
                    'featured_post_count' => 4,
                    'featured_post_group' => 'all',
                    'featured_post_position' => 'bottom',
                    'forest_title' => 'Vườn thảo dược',
                    'forest_description' => 'Khối giới thiệu vườn dược liệu và hành trình nghiên cứu.',
                    'forest_button_label' => 'Thăm vườn',
                    'forest_button_url' => '/explore',
                    'contact_title' => 'Liên hệ với chúng tôi',
                    'contact_email' => $this->defaultContactEmail(),
                    'contact_phone' => '0945673399',
                    'contact_address' => 'Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.',
                    'contact_map_latitude' => 21.0309218,
                    'contact_map_longitude' => 105.8204873,
                    'footer_title' => 'CÔNG TY CỔ PHẦN ỨNG DỤNG KHOA HỌC VÀ CÔNG NGHỆ HÓA SINH ALBA BIO',
                    'footer_address' => 'Địa chỉ: Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.',
                    'footer_phone' => '0945673399',
                    'footer_email' => $this->defaultContactEmail(),
                    'footer_tax_code' => '0110269973',
                    'footer_business_hours' => 'Giấy chứng nhận đăng ký kinh doanh số: 0110269973',
                    'footer_place_register' => 'Phòng Đăng ký kinh doanh, sở Kế hoạch & Đầu tư thành phố Hà Nội',
                    'cache_ttl' => 300,
                ],
            ],
            'fields' => array_merge([
                $this->configField('hero_title', 'Hero title', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('hero_subtitle', 'Hero subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_background_image', 'Hero background image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_description', 'Hero description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('hero_button_label', 'Hero button label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120']]),
                $this->configField('hero_button_url', 'Hero button URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('experts_title', 'Experts title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('experts_subtitle', 'Experts subtitle', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('experts_description', 'Experts description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('more_expert_title', 'More expert title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('more_expert_description', 'More expert description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('featured_product_section_title', 'Featured product section title', 'text', 'data', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('featured_product_ids', 'Manual product IDs', 'multiselect', 'data', ['source' => 'products', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_products,id'], 'col' => 'col-md-12']),
                $this->configField('featured_product_count', 'Featured product count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:24'], 'col' => 'col-md-4']),
                $this->configField('featured_product_category_id', 'Fallback product category', 'select', 'data', ['source' => 'product_categories', 'rules' => ['nullable', 'integer', 'exists:mer_product_categories,id'], 'col' => 'col-md-4']),
                $this->configField('featured_product_position', 'Product section position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('featured_post_section_title', 'Featured post section title', 'text', 'data', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('featured_post_ids', 'Manual blog post IDs', 'multiselect', 'data', ['source' => 'blog_posts', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_blog_posts,id'], 'col' => 'col-md-12']),
                $this->configField('featured_post_count', 'Featured post count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:24'], 'col' => 'col-md-4']),
                $this->configField('featured_post_group', 'Post group', 'select', 'data', ['options' => $options['content_groups'], 'rules' => ['nullable', 'string', 'in:all,event,health,product,checkout'], 'col' => 'col-md-4']),
                $this->configField('featured_post_position', 'Post section position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('forest_title', 'Forest title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('forest_description', 'Forest description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('forest_button_label', 'Forest button label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120']]),
                $this->configField('forest_button_url', 'Forest button URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('contact_title', 'Contact title', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('contact_email', 'Contact email', 'text', 'overview', ['rules' => ['nullable', 'email', 'max:255']]),
                $this->configField('contact_phone', 'Contact phone', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:50']]),
                $this->configField('contact_address', 'Contact address', 'textarea', 'overview', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
                $this->configField('contact_map_latitude', 'Map latitude', 'number', 'overview', ['rules' => ['nullable', 'numeric', 'between:-90,90'], 'step' => '0.000001', 'col' => 'col-md-6']),
                $this->configField('contact_map_longitude', 'Map longitude', 'number', 'overview', ['rules' => ['nullable', 'numeric', 'between:-180,180'], 'step' => '0.000001', 'col' => 'col-md-6']),
                $this->configField('footer_title', 'Footer company title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('footer_address', 'Footer address', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
                $this->configField('footer_phone', 'Footer phone', 'text', 'content', ['rules' => ['nullable', 'string', 'max:50']]),
                $this->configField('footer_email', 'Footer email', 'text', 'content', ['rules' => ['nullable', 'email', 'max:255']]),
                $this->configField('footer_tax_code', 'Footer tax code', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120']]),
                $this->configField('footer_business_hours', 'Footer business hours', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('footer_place_register', 'Footer place register', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
                $this->configField('cache_ttl', 'Cache TTL (seconds)', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:30', 'max:86400'], 'col' => 'col-md-4']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function contactDefinition(): array
    {
        return [
            'page_key' => 'contact',
            'name' => 'Contact Page',
            'short_name' => 'Contact',
            'description' => 'Trang contact gồm thông tin công ty, bản đồ, block hỗ trợ và nội dung form.',
            'group_key' => 'company',
            'group_name' => 'Brand & Company',
            'route_path' => '/contact',
            'sort_order' => 20,
            'preview_image' => 'contact.png',
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/contact-page',
                    'label' => 'Legacy contact payload',
                    'example_endpoint' => '/api/v1/mer/contact-page',
                ],
                [
                    'method' => 'POST',
                    'endpoint' => '/api/v1/mer/contact-page',
                    'label' => 'Contact form submit API',
                    'example_endpoint' => '/api/v1/mer/contact-page',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/contact-submissions',
                    'label' => 'Contact submissions API',
                    'example_endpoint' => '/api/v1/mer/contact-submissions?page=1&per_page=20',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/contact',
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/contact?with_schema=1',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'notes' => 'Trang contact cần map, thông tin công ty và phần mô tả form.',
                'config' => [
                    'page_title' => 'Thông tin liên hệ',
                    'intro_title' => 'Liên hệ để được tư vấn',
                    'intro_content' => 'Để lại thông tin để đội ngũ MER BIO hỗ trợ nhanh nhất.',
                    'hero_image' => '/images/contact/hero.png',
                    'office_label' => 'Văn phòng chính',
                    'address' => 'Số 171 Hoàng Hoa Thám, Quận Ba Đình, Hà Nội.',
                    'email' => $this->defaultContactEmail(),
                    'phone' => '0945673399',
                    'business_hours' => '08:00 - 17:30 từ Thứ 2 đến Thứ 7',
                    'map_latitude' => 21.0309218,
                    'map_longitude' => 105.8204873,
                    'map_embed_url' => 'https://www.google.com/maps?q=21.0309218,105.8204873&z=15&output=embed',
                    'support_group' => 'company',
                    'form_title' => 'Gửi câu hỏi cho chúng tôi',
                    'form_description' => 'Form liên hệ nhận đầy đủ họ tên, email, điện thoại và nội dung.',
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('intro_title', 'Intro title', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('office_label', 'Office label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('address', 'Address', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
                $this->configField('email', 'Email', 'text', 'content', ['rules' => ['nullable', 'email', 'max:255']]),
                $this->configField('phone', 'Phone', 'text', 'content', ['rules' => ['nullable', 'string', 'max:50']]),
                $this->configField('business_hours', 'Business hours', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('support_group', 'Support group', 'select', 'data', ['options' => ['company' => 'Company', 'all' => 'All', 'event' => 'Event', 'health' => 'Health', 'product' => 'Product', 'checkout' => 'Checkout'], 'rules' => ['nullable', 'string', 'in:all,event,health,product,checkout,company']]),
                $this->configField('map_latitude', 'Map latitude', 'number', 'data', ['rules' => ['nullable', 'numeric', 'between:-90,90'], 'step' => '0.000001']),
                $this->configField('map_longitude', 'Map longitude', 'number', 'data', ['rules' => ['nullable', 'numeric', 'between:-180,180'], 'step' => '0.000001']),
                $this->configField('map_embed_url', 'Map embed URL', 'textarea', 'data', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('form_title', 'Form title', 'text', 'data', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('form_description', 'Form description', 'textarea', 'data', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function affiliateDefinition(): array
    {
        return $this->genericContentLikeDefinition(
            pageKey: 'affiliate',
            name: 'Affiliate Page',
            shortName: 'Affiliate',
            description: 'Trang giới thiệu affiliate, benefits, CTA và nhóm nội dung hỗ trợ.',
            groupKey: 'company',
            groupName: 'Brand & Company',
            routePath: '/affiliate',
            previewImage: 'Affliiate.png',
            sortOrder: 30,
            defaults: [
                'page_title' => 'Cộng tác viên MER BIO',
                'page_subtitle' => 'Mô hình hoa hồng minh bạch, nội dung truyền thông rõ ràng.',
                'hero_image' => '/images/affiliate/hero.png',
                'intro_content' => 'Thiết lập trang affiliate cho frontend-public.',
                'section_title' => 'Quyền lợi nổi bật',
                'section_description' => 'Cấu hình mô tả quyền lợi, hoa hồng, CTA và liên kết hữu ích.',
                'position' => 'middle',
                'layout_mode' => 'split',
                'featured_product_ids' => [],
                'featured_product_count' => 4,
                'cta_label' => 'Tham gia ngay',
                'cta_url' => '/affiliate/register',
            ],
            extraFields: [
                $this->configField('featured_product_ids', 'Featured products', 'multiselect', 'data', ['source' => 'products', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_products,id'], 'col' => 'col-md-12']),
                $this->configField('featured_product_count', 'Featured product count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:24']]),
            ],
            apiEndpoints: [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/affiliate',
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/affiliate?with_schema=1',
                ],
            ],
        );
    }

    protected function eventDefinition(): array
    {
        return $this->genericPostLandingDefinition(
            pageKey: 'event',
            name: 'Event Listing',
            shortName: 'Event',
            description: 'Trang tổng hợp bài viết sự kiện, chọn bài nổi bật, số lượng và vị trí hiển thị.',
            routePath: '/blogs/event',
            previewImage: 'Event.png',
            sortOrder: 40,
            defaultGroup: 'event'
        );
    }

    protected function healthDefinition(): array
    {
        return $this->genericPostLandingDefinition(
            pageKey: 'health',
            name: 'Health Listing',
            shortName: 'Health',
            description: 'Trang tổng hợp bài viết sức khỏe, có bộ lọc category, bài nổi bật và layout riêng.',
            routePath: '/blogs/health',
            previewImage: 'Health.png',
            sortOrder: 50,
            defaultGroup: 'health'
        );
    }

    protected function blogDetailDefinition(): array
    {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => 'blog-detail',
            'name' => 'Blog Detail',
            'short_name' => 'Blog Detail',
            'description' => 'Template trang chi tiết bài viết với bài liên quan, tag và khối chia sẻ.',
            'group_key' => 'content',
            'group_name' => 'Content',
            'route_path' => '/blogs/{slug}',
            'route_example_path' => '/blogs/hoi-thao-thao-duoc',
            'sort_order' => 60,
            'preview_image' => 'Blog_details.png',
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/blog-detail',
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/blog-detail?with_schema=1',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/blogs',
                    'label' => 'Content detail API',
                    'example_endpoint' => '/api/v1/mer/blogs?category=event&slug=hoi-thao-thao-duoc',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/blogs',
                    'label' => 'Related content API',
                    'example_endpoint' => '/api/v1/mer/blogs?category=event&related_to=blog_201&per_page=3',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => 'Chi tiết bài viết',
                    'page_subtitle' => 'Mô tả layout cho trang chi tiết blog.',
                    'hero_image' => '/images/blog/detail.png',
                    'intro_content' => 'Bật tắt nhóm nội dung cho chi tiết blog.',
                    'related_post_ids' => [],
                    'related_post_count' => 3,
                    'related_group' => 'all',
                    'position' => 'bottom',
                    'show_author' => true,
                    'show_tags' => true,
                    'show_share_buttons' => true,
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('related_post_ids', 'Related posts', 'multiselect', 'data', ['source' => 'blog_posts', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_blog_posts,id'], 'col' => 'col-md-12']),
                $this->configField('related_post_count', 'Related post count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:12'], 'col' => 'col-md-4']),
                $this->configField('related_group', 'Related group', 'select', 'data', ['options' => $options['content_groups'], 'rules' => ['nullable', 'string', 'in:all,event,health,product,checkout'], 'col' => 'col-md-4']),
                $this->configField('position', 'Related block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('show_author', 'Show author block', 'checkbox', 'content', ['rules' => ['nullable', 'boolean'], 'col' => 'col-md-4']),
                $this->configField('show_tags', 'Show tags', 'checkbox', 'content', ['rules' => ['nullable', 'boolean'], 'col' => 'col-md-4']),
                $this->configField('show_share_buttons', 'Show share buttons', 'checkbox', 'content', ['rules' => ['nullable', 'boolean'], 'col' => 'col-md-4']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function categoryDefinition(): array
    {
        return $this->genericProductLandingDefinition(
            pageKey: 'category',
            name: 'Category Page',
            shortName: 'Category',
            description: 'Trang danh mục dạng list, chọn category, sản phẩm nổi bật và tiêu đề mô tả.',
            routePath: '/category',
            previewImage: 'Category.png',
            sortOrder: 70,
            layoutMode: 'stack'
        );
    }

    protected function categoryGridDefinition(): array
    {
        return $this->genericProductLandingDefinition(
            pageKey: 'category-grid',
            name: 'Category Grid',
            shortName: 'Category Grid',
            description: 'Trang danh mục dạng lưới, tối ưu cho block category nổi bật.',
            routePath: '/category-grid',
            previewImage: 'Category_luoi.png',
            sortOrder: 80,
            layoutMode: 'grid'
        );
    }

    protected function productDetailDefinition(): array
    {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => 'product-detail',
            'name' => 'Product Detail',
            'short_name' => 'Product Detail',
            'description' => 'Template trang chi tiết sản phẩm với related products, upsell và nội dung hỗ trợ.',
            'group_key' => 'catalog',
            'group_name' => 'Catalog',
            'route_path' => '/product/{slug}',
            'route_example_path' => '/product/vien-uong-collagen-plus-60-vien',
            'sort_order' => 90,
            'preview_image' => 'Product_details.png',
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/product-detail',
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/product-detail?with_schema=1',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/product/{id}',
                    'label' => 'Product detail API',
                    'example_endpoint' => '/api/v1/mer/product/4',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/product',
                    'label' => 'Related product feed API',
                    'example_endpoint' => '/api/v1/mer/product?page=1&per_page=4&category_id=11',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => 'Chi tiết sản phẩm',
                    'page_subtitle' => 'Cấu hình khối thông tin cho product detail.',
                    'hero_image' => '/images/products/detail.png',
                    'intro_content' => 'Thiết lập nội dung và danh sách sản phẩm liên quan.',
                    'related_product_ids' => [],
                    'related_product_count' => 4,
                    'product_category_ids' => [],
                    'position' => 'bottom',
                    'layout_mode' => 'split',
                    'show_specifications' => true,
                    'show_reviews' => true,
                    'cta_label' => 'Mua ngay',
                    'cta_url' => '/cart',
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('related_product_ids', 'Related products', 'multiselect', 'data', ['source' => 'products', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_products,id'], 'col' => 'col-md-12']),
                $this->configField('product_category_ids', 'Category focus', 'multiselect', 'data', ['source' => 'product_categories', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_product_categories,id'], 'col' => 'col-md-12']),
                $this->configField('related_product_count', 'Related product count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:12'], 'col' => 'col-md-4']),
                $this->configField('position', 'Related block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('layout_mode', 'Layout mode', 'select', 'data', ['options' => $options['layouts'], 'rules' => ['nullable', 'string', 'in:stack,grid,split,immersive'], 'col' => 'col-md-4']),
                $this->configField('show_specifications', 'Show specifications', 'checkbox', 'content', ['rules' => ['nullable', 'boolean'], 'col' => 'col-md-4']),
                $this->configField('show_reviews', 'Show reviews', 'checkbox', 'content', ['rules' => ['nullable', 'boolean'], 'col' => 'col-md-4']),
                $this->configField('cta_label', 'CTA label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120'], 'col' => 'col-md-4']),
                $this->configField('cta_url', 'CTA URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500'], 'col' => 'col-md-8']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function loginDefinition(): array
    {
        return $this->genericAuthDefinition(
            pageKey: 'login',
            name: 'Login Page',
            shortName: 'Login',
            description: 'Trang đăng nhập cho frontend-public.',
            routePath: '/login',
            previewImage: 'Log in.png',
            sortOrder: 100
        );
    }

    protected function signupDefinition(): array
    {
        return $this->genericAuthDefinition(
            pageKey: 'signup',
            name: 'Sign Up Page',
            shortName: 'Sign Up',
            description: 'Trang đăng ký tài khoản mới.',
            routePath: '/sign-up',
            previewImage: 'sign up.png',
            sortOrder: 110
        );
    }

    protected function forgotPasswordDefinition(): array
    {
        return $this->genericAuthDefinition(
            pageKey: 'forgot-password',
            name: 'Forgot Password',
            shortName: 'Forgot Password',
            description: 'Trang quên mật khẩu và hướng dẫn lấy lại mật khẩu.',
            routePath: '/forgot-password',
            previewImage: 'forget_password.png',
            sortOrder: 120
        );
    }

    protected function cartDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'cart',
            name: 'Cart',
            shortName: 'Cart',
            description: 'Trang giỏ hàng chính.',
            routePath: '/cart',
            previewImage: 'cart.png',
            sortOrder: 130
        );
    }

    protected function cartProcessingDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'cart-processing',
            name: 'Cart Processing',
            shortName: 'Cart Processing',
            description: 'Trang xử lý đơn trong giỏ hàng.',
            routePath: '/cart/processing',
            previewImage: 'cart_dang_xu_ly.png',
            sortOrder: 140
        );
    }

    protected function cartSummaryDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'cart-summary',
            name: 'Cart Summary',
            shortName: 'Cart Summary',
            description: 'Trang tổng hợp giỏ hàng và bước chuẩn bị thanh toán.',
            routePath: '/cart/review',
            previewImage: 'cart3.png',
            sortOrder: 150
        );
    }

    protected function chooseDayDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'choose-day',
            name: 'Choose Day',
            shortName: 'Choose Day',
            description: 'Trang chọn ngày nhận hàng/giao hàng.',
            routePath: '/checkout/choose-day',
            previewImage: 'choose_day.png',
            sortOrder: 160
        );
    }

    protected function paymentDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'payment',
            name: 'Payment',
            shortName: 'Payment',
            description: 'Trang chọn phương thức thanh toán và thông tin cần hiển thị.',
            routePath: '/payment',
            previewImage: 'payment.png',
            sortOrder: 170
        );
    }

    protected function paymentQrDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'payment-qr',
            name: 'Payment QR',
            shortName: 'Payment QR',
            description: 'Trang QR thanh toán.',
            routePath: '/payment/qr',
            previewImage: 'QR.png',
            sortOrder: 180
        );
    }

    protected function processingDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'processing',
            name: 'Processing',
            shortName: 'Processing',
            description: 'Trang trạng thái đang xử lý thanh toán/đơn hàng.',
            routePath: '/payment/processing',
            previewImage: 'processing.png',
            sortOrder: 190
        );
    }

    protected function paymentSuccessDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'payment-success',
            name: 'Payment Success',
            shortName: 'Success',
            description: 'Trang thanh toán thành công.',
            routePath: '/payment/success',
            previewImage: 'successful_payment.png',
            sortOrder: 200
        );
    }

    protected function paymentFailedDefinition(): array
    {
        return $this->genericCheckoutDefinition(
            pageKey: 'payment-failed',
            name: 'Payment Failed',
            shortName: 'Failed',
            description: 'Trang thanh toán thất bại.',
            routePath: '/payment/failed',
            previewImage: 'failed_payment.png',
            sortOrder: 210
        );
    }

    protected function genericPostLandingDefinition(
        string $pageKey,
        string $name,
        string $shortName,
        string $description,
        string $routePath,
        string $previewImage,
        int $sortOrder,
        string $defaultGroup
    ): array {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => $pageKey,
            'name' => $name,
            'short_name' => $shortName,
            'description' => $description,
            'group_key' => 'content',
            'group_name' => 'Content',
            'route_path' => $routePath,
            'sort_order' => $sortOrder,
            'preview_image' => $previewImage,
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey,
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey . '?with_schema=1',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/blogs',
                    'label' => 'Content feed API',
                    'example_endpoint' => '/api/v1/mer/blogs?category=' . $defaultGroup . '&page=1&per_page=9',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/blogs',
                    'label' => 'Content detail example API',
                    'example_endpoint' => '/api/v1/mer/blogs?category=' . $defaultGroup . '&slug=hoi-thao-thao-duoc',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => $name,
                    'page_subtitle' => 'Trang danh sách nội dung cho frontend-public.',
                    'hero_image' => '/images/content/' . $pageKey . '.png',
                    'intro_content' => 'Thiết lập danh sách bài viết, vị trí block và nhóm nội dung.',
                    'post_ids' => [],
                    'blog_category_ids' => [],
                    'post_count' => 6,
                    'group' => $defaultGroup,
                    'position' => 'middle',
                    'layout_mode' => 'grid',
                    'cta_label' => 'Xem thêm',
                    'cta_url' => '/blogs/' . $defaultGroup,
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('post_ids', 'Featured posts', 'multiselect', 'data', ['source' => 'blog_posts', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_blog_posts,id'], 'col' => 'col-md-12']),
                $this->configField('blog_category_ids', 'Blog categories', 'multiselect', 'data', ['source' => 'blog_categories', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_blog_categories,id'], 'col' => 'col-md-12']),
                $this->configField('post_count', 'Post count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:24'], 'col' => 'col-md-3']),
                $this->configField('group', 'Content group', 'select', 'data', ['options' => $options['content_groups'], 'rules' => ['nullable', 'string', 'in:all,event,health,product,checkout'], 'col' => 'col-md-3']),
                $this->configField('position', 'Block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-3']),
                $this->configField('layout_mode', 'Layout mode', 'select', 'data', ['options' => $options['layouts'], 'rules' => ['nullable', 'string', 'in:stack,grid,split,immersive'], 'col' => 'col-md-3']),
                $this->configField('cta_label', 'CTA label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120'], 'col' => 'col-md-4']),
                $this->configField('cta_url', 'CTA URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500'], 'col' => 'col-md-8']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function genericProductLandingDefinition(
        string $pageKey,
        string $name,
        string $shortName,
        string $description,
        string $routePath,
        string $previewImage,
        int $sortOrder,
        string $layoutMode
    ): array {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => $pageKey,
            'name' => $name,
            'short_name' => $shortName,
            'description' => $description,
            'group_key' => 'catalog',
            'group_name' => 'Catalog',
            'route_path' => $routePath,
            'sort_order' => $sortOrder,
            'preview_image' => $previewImage,
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey,
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey . '?with_schema=1',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/product-categories',
                    'label' => 'Category source API',
                    'example_endpoint' => '/api/v1/mer/product-categories?page=1&per_page=20',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/product',
                    'label' => 'Product source API',
                    'example_endpoint' => '/api/v1/mer/product?page=1&per_page=8',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => $name,
                    'page_subtitle' => 'Thiết lập nội dung, category và sản phẩm nổi bật.',
                    'hero_image' => '/images/catalog/' . $pageKey . '.png',
                    'intro_content' => 'Quản lý nhóm category, sản phẩm và vị trí hiển thị.',
                    'featured_category_ids' => [],
                    'featured_product_ids' => [],
                    'featured_product_count' => 8,
                    'position' => 'middle',
                    'layout_mode' => $layoutMode,
                    'section_title' => 'Bộ sưu tập nổi bật',
                    'section_description' => 'Chọn chính xác danh mục và sản phẩm muốn đẩy lên frontend-public.',
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('featured_category_ids', 'Featured categories', 'multiselect', 'data', ['source' => 'product_categories', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_product_categories,id'], 'col' => 'col-md-12']),
                $this->configField('featured_product_ids', 'Featured products', 'multiselect', 'data', ['source' => 'products', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_products,id'], 'col' => 'col-md-12']),
                $this->configField('featured_product_count', 'Featured product count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:24'], 'col' => 'col-md-4']),
                $this->configField('position', 'Block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('layout_mode', 'Layout mode', 'select', 'data', ['options' => $options['layouts'], 'rules' => ['nullable', 'string', 'in:stack,grid,split,immersive'], 'col' => 'col-md-4']),
                $this->configField('section_title', 'Section title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('section_description', 'Section description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function genericAuthDefinition(
        string $pageKey,
        string $name,
        string $shortName,
        string $description,
        string $routePath,
        string $previewImage,
        int $sortOrder
    ): array {
        return [
            'page_key' => $pageKey,
            'name' => $name,
            'short_name' => $shortName,
            'description' => $description,
            'group_key' => 'auth',
            'group_name' => 'Auth',
            'route_path' => $routePath,
            'sort_order' => $sortOrder,
            'preview_image' => $previewImage,
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey,
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey . '?with_schema=1',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => $name,
                    'page_subtitle' => 'Thiết lập giao diện và nội dung cho page auth.',
                    'hero_image' => '/images/auth/' . $pageKey . '.png',
                    'background_image' => '/images/auth/background.png',
                    'intro_content' => 'Cập nhật tiêu đề, mô tả, legal note và đường dẫn điều hướng.',
                    'form_title' => $name,
                    'form_description' => 'Form auth dùng cho frontend-public.',
                    'cta_label' => 'Tiếp tục',
                    'cta_url' => $routePath,
                    'support_note' => 'Liên hệ hotline nếu cần hỗ trợ.',
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('background_image', 'Background image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('form_title', 'Form title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('form_description', 'Form description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
                $this->configField('cta_label', 'CTA label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120'], 'col' => 'col-md-4']),
                $this->configField('cta_url', 'CTA URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500'], 'col' => 'col-md-8']),
                $this->configField('support_note', 'Support note', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:1000'], 'col' => 'col-12']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function genericCheckoutDefinition(
        string $pageKey,
        string $name,
        string $shortName,
        string $description,
        string $routePath,
        string $previewImage,
        int $sortOrder
    ): array {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => $pageKey,
            'name' => $name,
            'short_name' => $shortName,
            'description' => $description,
            'group_key' => 'checkout',
            'group_name' => 'Checkout & Payment',
            'route_path' => $routePath,
            'sort_order' => $sortOrder,
            'preview_image' => $previewImage,
            'api_endpoints' => [
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey,
                    'label' => 'Headless page config',
                    'example_endpoint' => '/api/v1/mer/frontend-pages/' . $pageKey . '?with_schema=1',
                ],
                [
                    'method' => 'GET',
                    'endpoint' => '/api/v1/mer/payment-methods',
                    'label' => 'Payment source API',
                    'example_endpoint' => '/api/v1/mer/payment-methods?page=1&per_page=20',
                ],
            ],
            'defaults' => [
                'status' => 'published',
                'config' => [
                    'page_title' => $name,
                    'page_subtitle' => 'Thiết lập nội dung và trạng thái cho checkout/payment flow.',
                    'hero_image' => '/images/checkout/' . $pageKey . '.png',
                    'intro_content' => 'Quản lý bước, note, CTA và gợi ý sản phẩm.',
                    'step_label' => 'Bước xử lý',
                    'notice_content' => 'Thông báo hiển thị cho bước hiện tại.',
                    'cta_label' => 'Tiếp tục',
                    'cta_url' => $routePath,
                    'position' => 'middle',
                    'layout_mode' => 'split',
                    'product_ids' => [],
                    'product_count' => 3,
                ],
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('step_label', 'Step label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255'], 'col' => 'col-md-4']),
                $this->configField('cta_label', 'CTA label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120'], 'col' => 'col-md-4']),
                $this->configField('cta_url', 'CTA URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500'], 'col' => 'col-md-4']),
                $this->configField('notice_content', 'Notice content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('product_ids', 'Suggested products', 'multiselect', 'data', ['source' => 'products', 'rules' => ['nullable', 'array'], 'cast_items' => 'int', 'item_rules' => ['integer', 'exists:mer_products,id'], 'col' => 'col-md-12']),
                $this->configField('product_count', 'Suggested product count', 'number', 'data', ['rules' => ['nullable', 'integer', 'min:1', 'max:12'], 'col' => 'col-md-4']),
                $this->configField('position', 'Block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('layout_mode', 'Layout mode', 'select', 'data', ['options' => $options['layouts'], 'rules' => ['nullable', 'string', 'in:stack,grid,split,immersive'], 'col' => 'col-md-4']),
            ], $this->defaultSeoFields()),
        ];
    }

    protected function genericContentLikeDefinition(
        string $pageKey,
        string $name,
        string $shortName,
        string $description,
        string $groupKey,
        string $groupName,
        string $routePath,
        ?string $previewImage,
        int $sortOrder,
        array $defaults,
        array $extraFields,
        array $apiEndpoints
    ): array {
        $options = $this->staticSelectOptions();

        return [
            'page_key' => $pageKey,
            'name' => $name,
            'short_name' => $shortName,
            'description' => $description,
            'group_key' => $groupKey,
            'group_name' => $groupName,
            'route_path' => $routePath,
            'sort_order' => $sortOrder,
            'preview_image' => $previewImage,
            'api_endpoints' => $apiEndpoints,
            'defaults' => [
                'status' => 'published',
                'config' => $defaults,
            ],
            'fields' => array_merge([
                $this->configField('page_title', 'Page title', 'text', 'overview'),
                $this->configField('page_subtitle', 'Page subtitle', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('hero_image', 'Hero image', 'text', 'overview', ['rules' => ['nullable', 'string', 'max:500']]),
                $this->configField('intro_content', 'Intro content', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('section_title', 'Section title', 'text', 'content', ['rules' => ['nullable', 'string', 'max:255']]),
                $this->configField('section_description', 'Section description', 'textarea', 'content', ['rules' => ['nullable', 'string', 'max:2000'], 'col' => 'col-12']),
                $this->configField('position', 'Block position', 'select', 'data', ['options' => $options['positions'], 'rules' => ['nullable', 'string', 'in:hero,top,middle,sidebar,bottom,footer'], 'col' => 'col-md-4']),
                $this->configField('layout_mode', 'Layout mode', 'select', 'data', ['options' => $options['layouts'], 'rules' => ['nullable', 'string', 'in:stack,grid,split,immersive'], 'col' => 'col-md-4']),
                $this->configField('cta_label', 'CTA label', 'text', 'content', ['rules' => ['nullable', 'string', 'max:120'], 'col' => 'col-md-4']),
                $this->configField('cta_url', 'CTA URL', 'text', 'content', ['rules' => ['nullable', 'string', 'max:500'], 'col' => 'col-md-8']),
            ], $extraFields, $this->defaultSeoFields()),
        ];
    }

    protected function defaultContactEmail(): string
    {
        $email = trim((string) config('mail.from.address', ''));

        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : 'support@example.com';
    }
}
