<?php

namespace Botble\Mer\Services\Frontend;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Media\Facades\RvMedia;
use Botble\Mer\Models\MerBlogPost;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class BlogsDataService
{
    public function getBlogs(array $filters, bool $refresh = false): array
    {
        $normalized = $this->normalizeFilters($filters);

        $cacheVersion = $this->settingString('mer_frontend_blogs_cache_version', 'v1');
        $cacheTtl = max($this->settingInt('mer_frontend_blogs_cache_ttl', 300), 30);
        $cacheKey = sprintf(
            'mer:api:blogs:%s:%s:%s',
            app()->getLocale(),
            $cacheVersion,
            md5(json_encode($normalized, JSON_UNESCAPED_UNICODE))
        );

        if ($refresh) {
            Cache::forget($cacheKey);
        }

        return Cache::remember(
            $cacheKey,
            now()->addSeconds($cacheTtl),
            fn (): array => $this->buildBlogsData($normalized)
        );
    }

    public function getSettings(): array
    {
        return [
            'eventCategorySlug' => $this->resolveCategorySlug('event'),
            'healthCategorySlug' => $this->resolveCategorySlug('health'),
            'defaultPerPage' => $this->defaultPerPage(),
            'maxPerPage' => $this->maxPerPage(),
            'recentPerPage' => $this->recentPerPage(),
            'defaultAuthor' => $this->defaultAuthor(),
            'cacheTtl' => max($this->settingInt('mer_frontend_blogs_cache_ttl', 300), 30),
            'notes' => $this->settingString('mer_frontend_blogs_notes', ''),
        ];
    }

    public function updateSettings(array $payload): array
    {
        $toSave = [];

        if (array_key_exists('event_category_slug', $payload)) {
            $toSave['mer_frontend_blogs_event_category_slug'] = $this->normalizeCategorySlug($payload['event_category_slug']);
        }

        if (array_key_exists('health_category_slug', $payload)) {
            $toSave['mer_frontend_blogs_health_category_slug'] = $this->normalizeCategorySlug($payload['health_category_slug']);
        }

        if (array_key_exists('default_per_page', $payload)) {
            $toSave['mer_frontend_blogs_default_per_page'] = max(1, (int) $payload['default_per_page']);
        }

        if (array_key_exists('max_per_page', $payload)) {
            $toSave['mer_frontend_blogs_max_per_page'] = max(1, (int) $payload['max_per_page']);
        }

        if (array_key_exists('recent_per_page', $payload)) {
            $toSave['mer_frontend_blogs_recent_per_page'] = max(1, (int) $payload['recent_per_page']);
        }

        if (array_key_exists('default_author', $payload)) {
            $toSave['mer_frontend_blogs_default_author'] = trim((string) $payload['default_author']);
        }

        if (array_key_exists('cache_ttl', $payload)) {
            $toSave['mer_frontend_blogs_cache_ttl'] = max(30, (int) $payload['cache_ttl']);
        }

        if (array_key_exists('notes', $payload)) {
            $toSave['mer_frontend_blogs_notes'] = trim((string) $payload['notes']);
        }

        if ($toSave) {
            $defaultPerPage = (int) ($toSave['mer_frontend_blogs_default_per_page'] ?? $this->defaultPerPage());
            $maxPerPage = (int) ($toSave['mer_frontend_blogs_max_per_page'] ?? $this->maxPerPage());
            $recentPerPage = (int) ($toSave['mer_frontend_blogs_recent_per_page'] ?? $this->recentPerPage());

            if ($maxPerPage < $defaultPerPage) {
                $maxPerPage = $defaultPerPage;
            }

            if ($recentPerPage > $maxPerPage) {
                $recentPerPage = $maxPerPage;
            }

            $toSave['mer_frontend_blogs_default_per_page'] = $defaultPerPage;
            $toSave['mer_frontend_blogs_max_per_page'] = $maxPerPage;
            $toSave['mer_frontend_blogs_recent_per_page'] = $recentPerPage;
            $toSave['mer_frontend_blogs_cache_version'] = now()->format('U.u');

            setting()->set($toSave)->save();
        }

        return $this->getSettings();
    }

    public function resolveInternalPostIdByPublicNumericId(string $categoryAlias, int $publicId): ?int
    {
        $id = $this->baseQuery($categoryAlias, $this->resolveCategorySlug($categoryAlias))
            ->where('public_id', $publicId)
            ->value('id');

        return $id ? (int) $id : null;
    }

    protected function buildBlogsData(array $filters): array
    {
        $query = $this->baseQuery($filters['category'], $filters['category_slug']);

        if ($filters['id_raw'] !== '') {
            $internalPostId = $this->resolveInternalPostId($query, $filters['id_raw']);

            if (! $internalPostId) {
                return $this->singleResult(null, $filters['category']);
            }

            $post = (clone $query)->where('id', $internalPostId)->first();

            return $this->singleResult($post, $filters['category']);
        }

        if ($filters['slug']) {
            $post = (clone $query)->where('slug', $filters['slug'])->first();

            return $this->singleResult($post, $filters['category']);
        }

        if ($filters['related_to']) {
            $relatedResult = $this->relatedResult($filters, $query);

            if ($relatedResult !== null) {
                return $relatedResult;
            }
        }

        if ($filters['q'] !== '') {
            $keyword = '%' . $filters['q'] . '%';

            $query->where(function (Builder $searchQuery) use ($keyword): void {
                $searchQuery
                    ->where('title', 'LIKE', $keyword)
                    ->orWhere('excerpt', 'LIKE', $keyword)
                    ->orWhere('content', 'LIKE', $keyword);
            });
        }

        if ($filters['featured'] !== null) {
            $query->where('is_featured', $filters['featured']);
        }

        $query
            ->orderByDesc('is_featured')
            ->orderByDesc('published_at')
            ->orderByDesc('created_at');

        $paginator = $query->paginate(
            $filters['per_page'],
            ['*'],
            'page',
            $filters['page']
        );

        return [
            'items' => $paginator->getCollection()
                ->map(fn (MerBlogPost $post): array => $this->transformPost($post, $filters['category']))
                ->values()
                ->all(),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
        ];
    }

    protected function relatedResult(array $filters, Builder $baseQuery): ?array
    {
        $relatedId = $this->resolveInternalPostId($baseQuery, $filters['related_to']);

        if (! $relatedId) {
            return [
                'items' => [],
                'page' => 1,
                'per_page' => $filters['per_page'],
                'total' => 0,
                'last_page' => 1,
                'source_found' => false,
            ];
        }

        $sourcePost = (clone $baseQuery)
            ->with(['categories', 'tags'])
            ->where('id', $relatedId)
            ->first();

        if (! $sourcePost) {
            return [
                'items' => [],
                'page' => 1,
                'per_page' => $filters['per_page'],
                'total' => 0,
                'last_page' => 1,
                'source_found' => false,
            ];
        }

        $sourceCategoryIds = $sourcePost->categories->pluck('id')->map(fn ($id) => (int) $id)->all();
        $sourceTagIds = $sourcePost->tags->pluck('id')->map(fn ($id) => (int) $id)->all();

        $relatedQuery = clone $baseQuery;
        $relatedQuery
            ->where('id', '!=', $sourcePost->getKey())
            ->where(function (Builder $query) use ($sourceCategoryIds, $sourceTagIds): void {
                if (! empty($sourceCategoryIds)) {
                    $query->whereHas('categories', fn (Builder $categoryQuery) => $categoryQuery->whereIn('mer_blog_categories.id', $sourceCategoryIds));
                }

                if (! empty($sourceTagIds)) {
                    if (! empty($sourceCategoryIds)) {
                        $query->orWhereHas('tags', fn (Builder $tagQuery) => $tagQuery->whereIn('mer_blog_tags.id', $sourceTagIds));
                    } else {
                        $query->whereHas('tags', fn (Builder $tagQuery) => $tagQuery->whereIn('mer_blog_tags.id', $sourceTagIds));
                    }
                }
            })
            ->orderByDesc('is_featured')
            ->orderByDesc('published_at')
            ->orderByDesc('created_at');

        $paginator = $relatedQuery->paginate(
            $filters['per_page'],
            ['*'],
            'page',
            $filters['page']
        );

        return [
            'items' => $paginator->getCollection()
                ->map(fn (MerBlogPost $post): array => $this->transformPost($post, $filters['category']))
                ->values()
                ->all(),
            'page' => (int) $paginator->currentPage(),
            'per_page' => (int) $paginator->perPage(),
            'total' => (int) $paginator->total(),
            'last_page' => (int) $paginator->lastPage(),
            'source_found' => true,
        ];
    }

    protected function singleResult(?MerBlogPost $post, string $category): array
    {
        if (! $post) {
            return [
                'items' => [],
                'page' => 1,
                'per_page' => 1,
                'total' => 0,
                'last_page' => 1,
            ];
        }

        return [
            'items' => [$this->transformPost($post, $category)],
            'page' => 1,
            'per_page' => 1,
            'total' => 1,
            'last_page' => 1,
        ];
    }

    protected function baseQuery(string $categoryAlias, string $categorySlug): Builder
    {
        [$minPublicId, $maxPublicId] = $this->publicIdRange($categoryAlias);

        return MerBlogPost::query()
            ->where('status', BaseStatusEnum::PUBLISHED)
            ->whereBetween('public_id', [$minPublicId, $maxPublicId])
            ->with(['categories', 'tags'])
            ->whereHas('categories', function (Builder $query) use ($categorySlug): void {
                $query
                    ->where('mer_blog_categories.slug', $categorySlug)
                    ->where('mer_blog_categories.status', BaseStatusEnum::PUBLISHED);
            });
    }

    protected function transformPost(MerBlogPost $post, string $categoryAlias): array
    {
        $defaultExcerpt = Str::limit(trim(strip_tags((string) ($post->content ?? ''))), 220);

        return [
            'id' => 'blog_' . (int) $post->public_id,
            'slug' => (string) ($post->slug ?: Str::slug((string) $post->title)),
            'title' => (string) $post->title,
            'excerpt' => (string) ($post->excerpt ?: $defaultExcerpt),
            'content' => (string) ($post->content ?? ''),
            'thumbnail' => $this->normalizeThumbnail($post->thumbnail),
            'category' => $this->detectCategoryAlias($post, $categoryAlias),
            'author' => trim((string) ($post->author_name ?? '')) ?: $this->defaultAuthor(),
            'featured' => (bool) $post->is_featured,
            'publishedAt' => ($post->published_at ?: $post->created_at)?->toIso8601String(),
        ];
    }

    protected function normalizeThumbnail(?string $thumbnail): ?string
    {
        $value = trim((string) $thumbnail);

        if ($value === '') {
            return null;
        }

        if (
            str_starts_with($value, 'http://')
            || str_starts_with($value, 'https://')
            || str_starts_with($value, '//')
            || str_starts_with($value, 'data:')
        ) {
            return $value;
        }

        return RvMedia::url($value);
    }

    protected function normalizeFilters(array $filters): array
    {
        $category = (string) ($filters['category'] ?? 'event');
        $page = max(1, (int) ($filters['page'] ?? 1));
        $requestedPerPage = (int) ($filters['per_page'] ?? 0);
        $recent = (bool) ($filters['recent'] ?? false);
        $featured = $filters['featured'] ?? null;

        if ($recent && $requestedPerPage <= 0) {
            $requestedPerPage = $this->recentPerPage();
        }

        if ($requestedPerPage <= 0) {
            $requestedPerPage = $this->defaultPerPage();
        }

        $maxPerPage = $this->maxPerPage();
        $perPage = max(1, min($requestedPerPage, $maxPerPage));

        return [
            'category' => $category,
            'category_slug' => $this->resolveCategorySlug($category),
            'page' => $page,
            'per_page' => $perPage,
            'q' => trim((string) ($filters['q'] ?? '')),
            'featured' => $featured === null ? null : (bool) $featured,
            'id_raw' => trim((string) ($filters['id'] ?? '')),
            'id' => $this->parseBlogIdentifier($filters['id'] ?? null),
            'slug' => trim((string) ($filters['slug'] ?? '')),
            'related_to' => trim((string) ($filters['related_to'] ?? '')),
            'recent' => $recent,
        ];
    }

    protected function parseBlogIdentifier(mixed $value): ?int
    {
        $stringValue = trim((string) $value);

        if ($stringValue === '') {
            return null;
        }

        if (preg_match('/(\d+)$/', $stringValue, $matches)) {
            return (int) $matches[1];
        }

        return null;
    }

    protected function resolveCategorySlug(string $categoryAlias): string
    {
        $settingKey = $categoryAlias === 'health'
            ? 'mer_frontend_blogs_health_category_slug'
            : 'mer_frontend_blogs_event_category_slug';

        $slug = $this->normalizeCategorySlug($this->settingString($settingKey, $categoryAlias));

        if ($slug !== '') {
            return $slug;
        }

        return $categoryAlias;
    }

    protected function normalizeCategorySlug(mixed $slug): string
    {
        $value = trim((string) $slug);

        if ($value === '') {
            return '';
        }

        return Str::slug($value);
    }

    protected function defaultPerPage(): int
    {
        return max(1, $this->settingInt('mer_frontend_blogs_default_per_page', 9));
    }

    protected function maxPerPage(): int
    {
        $value = max(1, $this->settingInt('mer_frontend_blogs_max_per_page', 50));

        return max($value, $this->defaultPerPage());
    }

    protected function recentPerPage(): int
    {
        $value = max(1, $this->settingInt('mer_frontend_blogs_recent_per_page', 5));

        return min($value, $this->maxPerPage());
    }

    protected function defaultAuthor(): string
    {
        $author = $this->settingString('mer_frontend_blogs_default_author', 'MER Team');

        return $author !== '' ? $author : 'MER Team';
    }

    protected function settingInt(string $key, int $default = 0): int
    {
        $value = setting($key, $default);

        if ($value === null || $value === '') {
            return $default;
        }

        return (int) $value;
    }

    protected function settingString(string $key, string $default = ''): string
    {
        $value = setting($key, $default);

        if ($value === null) {
            return $default;
        }

        return trim((string) $value);
    }

    protected function resolveInternalPostId(Builder $baseQuery, mixed $identifier): ?int
    {
        $numericIdentifier = $this->parseBlogIdentifier($identifier);

        if (! $numericIdentifier) {
            return null;
        }

        $exactPostId = (clone $baseQuery)
            ->where('id', $numericIdentifier)
            ->value('id');

        if ($exactPostId) {
            return (int) $exactPostId;
        }

        $publicMappedId = (clone $baseQuery)
            ->where('public_id', $numericIdentifier)
            ->value('id');

        return $publicMappedId ? (int) $publicMappedId : null;
    }

    protected function detectCategoryAlias(MerBlogPost $post, string $fallback = 'event'): string
    {
        if ($this->isPublicIdInRange((int) $post->public_id, 'health')) {
            return 'health';
        }

        if ($this->isPublicIdInRange((int) $post->public_id, 'event')) {
            return 'event';
        }

        $post->loadMissing('categories');

        $healthSlug = $this->resolveCategorySlug('health');
        $eventSlug = $this->resolveCategorySlug('event');

        foreach ($post->categories as $category) {
            $slug = (string) ($category->slug ?? '');

            if ($slug === $healthSlug) {
                return 'health';
            }

            if ($slug === $eventSlug) {
                return 'event';
            }
        }

        return $fallback;
    }

    protected function publicIdRange(string $categoryAlias): array
    {
        if ($categoryAlias === 'health') {
            return [301, 399];
        }

        return [201, 299];
    }

    protected function isPublicIdInRange(int $publicId, string $categoryAlias): bool
    {
        [$minPublicId, $maxPublicId] = $this->publicIdRange($categoryAlias);

        return $publicId >= $minPublicId && $publicId <= $maxPublicId;
    }
}
