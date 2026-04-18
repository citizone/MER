<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Http\Requests\MerBlogCategoryRequest;
use Botble\Mer\Models\MerBlogCategory;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MerBlogCategoryController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle('MER: Blog Categories');

        return view('plugins/mer::blog-categories.index');
    }

    public function create(): View
    {
        $this->pageTitle('MER: Create Blog Category');

        $category = new MerBlogCategory();

        return view('plugins/mer::blog-categories.create', [
            'category' => $category,
            'parentOptions' => $this->parentOptions(),
        ]);
    }

    public function store(MerBlogCategoryRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $slug = Str::slug((string) ($validated['slug'] ?: $validated['name']));

        $category = MerBlogCategory::query()->create([
            'name' => $validated['name'],
            'slug' => $this->makeUniqueSlug($slug),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => $validated['status'],
        ]);

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.blog-categories.index')
                ->with('success_msg', 'Category created successfully.');
        }

        return redirect()
            ->route('mer.blog-categories.edit', $category->getKey())
            ->with('success_msg', 'Category created successfully.');
    }

    public function show(MerBlogCategory $category): View
    {
        $this->pageTitle('MER: View Blog Category');

        return view('plugins/mer::blog-categories.show', [
            'category' => $category,
        ]);
    }

    public function edit(MerBlogCategory $category): View
    {
        $this->pageTitle('MER: Edit Blog Category');

        return view('plugins/mer::blog-categories.edit', [
            'category' => $category,
            'parentOptions' => $this->parentOptions((int) $category->getKey()),
        ]);
    }

    public function update(MerBlogCategory $category, MerBlogCategoryRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $slug = Str::slug((string) ($validated['slug'] ?: $validated['name']));

        $category->fill([
            'name' => $validated['name'],
            'slug' => $this->makeUniqueSlug($slug, (int) $category->getKey()),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => $validated['status'],
        ])->save();

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.blog-categories.index')
                ->with('success_msg', 'Category updated successfully.');
        }

        return redirect()
            ->route('mer.blog-categories.edit', $category->getKey())
            ->with('success_msg', 'Category updated successfully.');
    }

    public function destroy(MerBlogCategory $category): RedirectResponse
    {
        $protectedSlugs = [
            $this->resolveCategorySlug('event'),
            $this->resolveCategorySlug('health'),
        ];

        if (in_array($category->slug, $protectedSlugs, true)) {
            return redirect()
                ->route('mer.blog-categories.index')
                ->with('error_msg', 'Không thể xóa category đang được map cho frontend event/health.');
        }

        $category->delete();

        return redirect()
            ->route('mer.blog-categories.index')
            ->with('success_msg', 'Category deleted successfully.');
    }

    public function reports(): View
    {
        $this->pageTitle('MER: Blog Category Reports');

        return view('plugins/mer::blog-categories.reports');
    }

    protected function parentOptions(?int $ignoreId = null): array
    {
        $categories = MerBlogCategory::query()
            ->select(['id', 'name', 'parent_id'])
            ->orderBy('name')
            ->get();

        $grouped = $categories->groupBy(fn (MerBlogCategory $item) => (int) ($item->parent_id ?? 0));

        $options = ['' => '-- Không có --'];

        $walk = function (int $parentId, string $prefix = '') use (&$walk, &$options, $grouped, $ignoreId): void {
            /** @var Collection<int, MerBlogCategory> $children */
            $children = $grouped->get($parentId, collect());

            foreach ($children as $child) {
                if ($ignoreId && (int) $child->getKey() === $ignoreId) {
                    continue;
                }

                $options[(string) $child->getKey()] = $prefix . $child->name;

                $walk((int) $child->getKey(), $prefix . '— ');
            }
        };

        $walk(0);

        return $options;
    }

    protected function makeUniqueSlug(string $slug, ?int $ignoreId = null): string
    {
        $normalized = trim($slug);

        if ($normalized === '') {
            $normalized = 'category';
        }

        $candidate = $normalized;
        $increment = 1;

        while (
            MerBlogCategory::query()
                ->where('slug', $candidate)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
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
}
