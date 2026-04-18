<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Http\Requests\MerBlogPostRequest;
use Botble\Mer\Database\Seeders\MerBlogSeeder;
use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerBlogTag;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MerBlogPostController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle('MER: Blog Posts');

        return view('plugins/mer::blog-posts.index');
    }

    public function create(): View
    {
        $this->pageTitle('MER: Create Blog Post');

        $post = new MerBlogPost([
            'author_name' => (string) setting('mer_frontend_blogs_default_author', 'MER Team'),
            'status' => BaseStatusEnum::PUBLISHED,
        ]);

        return view('plugins/mer::blog-posts.create', [
            'post' => $post,
            'categories' => $this->categoryOptions(),
            'tags' => $this->tagOptions(),
            'selectedCategoryIds' => [],
            'selectedTagIds' => [],
            'selectedCategoryAlias' => 'event',
            'newTags' => '',
        ]);
    }

    public function store(MerBlogPostRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $categoryAlias = (string) $validated['category_alias'];

        $slug = Str::slug((string) ($validated['slug'] ?: $validated['title']));
        $status = (string) $validated['status'];

        $post = MerBlogPost::query()->create([
            'public_id' => $this->nextPublicId($categoryAlias),
            'title' => (string) $validated['title'],
            'slug' => $this->makeUniquePostSlug($slug),
            'excerpt' => $validated['excerpt'] ?? null,
            'content' => $validated['content'] ?? null,
            'thumbnail' => $validated['thumbnail'] ?? null,
            'author_name' => trim((string) ($validated['author_name'] ?? '')) ?: (string) setting('mer_frontend_blogs_default_author', 'MER Team'),
            'is_featured' => (bool) ($validated['featured'] ?? false),
            'status' => $status,
            'published_at' => $this->normalizePublishedAt($validated['published_at'] ?? null, $status),
            'views' => 0,
        ]);

        $this->syncPostRelations(
            $post,
            $categoryAlias,
            $validated['category_ids'] ?? [],
            $validated['tag_ids'] ?? [],
            (string) ($validated['new_tags'] ?? '')
        );

        return redirect()
            ->route('mer.blog-posts.edit', $post->getKey())
            ->with('success_msg', 'Post created successfully.');
    }

    public function edit(MerBlogPost $post): View
    {
        $this->pageTitle('MER: Edit Blog Post');

        $post->load(['categories', 'tags']);

        return view('plugins/mer::blog-posts.edit', [
            'post' => $post,
            'categories' => $this->categoryOptions(),
            'tags' => $this->tagOptions(),
            'selectedCategoryIds' => $post->categories->pluck('id')->map(fn ($id) => (int) $id)->all(),
            'selectedTagIds' => $post->tags->pluck('id')->map(fn ($id) => (int) $id)->all(),
            'selectedCategoryAlias' => $this->resolveCategoryAliasByPost($post),
            'newTags' => '',
        ]);
    }

    public function update(MerBlogPost $post, MerBlogPostRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $categoryAlias = (string) $validated['category_alias'];

        $slug = Str::slug((string) ($validated['slug'] ?: $validated['title']));
        $status = (string) $validated['status'];

        $post->fill([
            'title' => (string) $validated['title'],
            'slug' => $this->makeUniquePostSlug($slug, (int) $post->getKey()),
            'excerpt' => $validated['excerpt'] ?? null,
            'content' => $validated['content'] ?? null,
            'thumbnail' => $validated['thumbnail'] ?? null,
            'author_name' => trim((string) ($validated['author_name'] ?? '')) ?: (string) setting('mer_frontend_blogs_default_author', 'MER Team'),
            'is_featured' => (bool) ($validated['featured'] ?? false),
            'status' => $status,
            'published_at' => $this->normalizePublishedAt($validated['published_at'] ?? null, $status, $post->published_at),
        ]);

        if (! $this->isPublicIdInRange((int) $post->public_id, $categoryAlias)) {
            $post->public_id = $this->nextPublicId($categoryAlias, (int) $post->getKey());
        }

        $post->save();

        $this->syncPostRelations(
            $post,
            $categoryAlias,
            $validated['category_ids'] ?? [],
            $validated['tag_ids'] ?? [],
            (string) ($validated['new_tags'] ?? '')
        );

        return redirect()
            ->route('mer.blog-posts.edit', $post->getKey())
            ->with('success_msg', 'Post updated successfully.');
    }

    public function reports(): View
    {
        $this->pageTitle('MER: Blog Reports');

        return view('plugins/mer::blog-posts.reports');
    }

    public function destroy(MerBlogPost $post): RedirectResponse
    {
        $post->delete();

        return redirect()
            ->route('mer.blog-posts.index')
            ->with('success_msg', 'Post deleted successfully.');
    }

    public function seed(): RedirectResponse
    {
        app(MerBlogSeeder::class)->run();

        return redirect()
            ->route('mer.blog-posts.index')
            ->with('success_msg', 'Seeded MER blog demo data successfully.');
    }

    protected function categoryOptions(): Collection
    {
        return MerBlogCategory::query()
            ->orderBy('name')
            ->get();
    }

    protected function tagOptions(): Collection
    {
        return MerBlogTag::query()
            ->orderBy('name')
            ->get();
    }

    protected function syncPostRelations(
        MerBlogPost $post,
        string $categoryAlias,
        array $categoryIds,
        array $tagIds,
        string $newTags
    ): void {
        $frontendCategory = $this->resolveOrCreateFrontendCategory($categoryAlias);

        $normalizedCategoryIds = collect($categoryIds)
            ->map(fn ($id) => (int) $id)
            ->filter()
            ->push((int) $frontendCategory->getKey())
            ->unique()
            ->values()
            ->all();

        $syncCategoryIds = MerBlogCategory::query()
            ->whereIn('id', $normalizedCategoryIds)
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $post->categories()->sync($syncCategoryIds);

        $normalizedTagIds = collect($tagIds)
            ->map(fn ($id) => (int) $id)
            ->filter()
            ->unique()
            ->values()
            ->all();

        $newTagIds = $this->createOrFindTagsFromText($newTags);

        $syncTagIds = MerBlogTag::query()
            ->whereIn('id', array_unique(array_merge($normalizedTagIds, $newTagIds)))
            ->pluck('id')
            ->map(fn ($id) => (int) $id)
            ->all();

        $post->tags()->sync($syncTagIds);
    }

    protected function createOrFindTagsFromText(string $text): array
    {
        $names = collect(preg_split('/[,\n]+/', $text) ?: [])
            ->map(fn ($value) => trim((string) $value))
            ->filter()
            ->unique()
            ->values();

        $ids = [];

        foreach ($names as $name) {
            $slug = Str::slug($name);

            if ($slug === '') {
                continue;
            }

            $tag = MerBlogTag::query()
                ->where('slug', $slug)
                ->first();

            if (! $tag) {
                $tag = MerBlogTag::query()->create([
                    'name' => $name,
                    'slug' => $this->makeUniqueTagSlug($slug),
                    'description' => null,
                    'parent_id' => null,
                    'status' => BaseStatusEnum::PUBLISHED,
                ]);
            }

            $ids[] = (int) $tag->getKey();
        }

        return $ids;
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

    protected function resolveCategoryAliasByPost(MerBlogPost $post): string
    {
        $post->loadMissing('categories');

        if ($this->isPublicIdInRange((int) $post->public_id, 'health')) {
            return 'health';
        }

        if ($this->isPublicIdInRange((int) $post->public_id, 'event')) {
            return 'event';
        }

        $eventSlug = $this->resolveCategorySlug('event');
        $healthSlug = $this->resolveCategorySlug('health');

        foreach ($post->categories as $category) {
            if ((string) $category->slug === $eventSlug) {
                return 'event';
            }

            if ((string) $category->slug === $healthSlug) {
                return 'health';
            }
        }

        return 'event';
    }

    protected function resolveOrCreateFrontendCategory(string $alias): MerBlogCategory
    {
        $slug = $this->resolveCategorySlug($alias);

        $category = MerBlogCategory::query()
            ->where('slug', $slug)
            ->first();

        if (! $category) {
            $category = MerBlogCategory::query()->create([
                'name' => $alias === 'health' ? 'Health' : 'Events',
                'slug' => $this->makeUniqueCategorySlug($slug),
                'description' => null,
                'parent_id' => null,
                'status' => BaseStatusEnum::PUBLISHED,
            ]);
        }

        return $category;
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

    protected function resolveCategorySlug(string $alias): string
    {
        $key = $alias === 'health'
            ? 'mer_frontend_blogs_health_category_slug'
            : 'mer_frontend_blogs_event_category_slug';

        $slug = Str::slug((string) setting($key, $alias));

        return $slug !== '' ? $slug : $alias;
    }

    protected function normalizePublishedAt(mixed $publishedAt, string $status, ?Carbon $current = null): ?Carbon
    {
        if ($publishedAt) {
            return Carbon::parse($publishedAt);
        }

        if ($current) {
            return $current;
        }

        if ($status === BaseStatusEnum::PUBLISHED) {
            return now();
        }

        return null;
    }
}
