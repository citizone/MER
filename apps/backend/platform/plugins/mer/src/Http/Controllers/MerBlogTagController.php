<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Http\Requests\MerBlogTagRequest;
use Botble\Mer\Models\MerBlogTag;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

class MerBlogTagController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle('MER: Blog Tags');

        return view('plugins/mer::blog-tags.index');
    }

    public function create(): View
    {
        $this->pageTitle('MER: Create Blog Tag');

        $tag = new MerBlogTag();

        return view('plugins/mer::blog-tags.create', [
            'tag' => $tag,
            'parentOptions' => $this->parentOptions(),
        ]);
    }

    public function store(MerBlogTagRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $slug = Str::slug((string) ($validated['slug'] ?: $validated['name']));

        $tag = MerBlogTag::query()->create([
            'name' => $validated['name'],
            'slug' => $this->makeUniqueSlug($slug),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => $validated['status'],
        ]);

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.blog-tags.index')
                ->with('success_msg', 'Tag created successfully.');
        }

        return redirect()
            ->route('mer.blog-tags.edit', $tag->getKey())
            ->with('success_msg', 'Tag created successfully.');
    }

    public function show(MerBlogTag $tag): View
    {
        $this->pageTitle('MER: View Blog Tag');

        return view('plugins/mer::blog-tags.show', [
            'tag' => $tag,
        ]);
    }

    public function edit(MerBlogTag $tag): View
    {
        $this->pageTitle('MER: Edit Blog Tag');

        return view('plugins/mer::blog-tags.edit', [
            'tag' => $tag,
            'parentOptions' => $this->parentOptions((int) $tag->getKey()),
        ]);
    }

    public function update(MerBlogTag $tag, MerBlogTagRequest $request): RedirectResponse
    {
        $validated = $request->validated();
        $slug = Str::slug((string) ($validated['slug'] ?: $validated['name']));

        $tag->fill([
            'name' => $validated['name'],
            'slug' => $this->makeUniqueSlug($slug, (int) $tag->getKey()),
            'description' => $validated['description'] ?? null,
            'parent_id' => $validated['parent_id'] ?? null,
            'status' => $validated['status'],
        ])->save();

        if ($request->input('submit') === 'save_exit') {
            return redirect()
                ->route('mer.blog-tags.index')
                ->with('success_msg', 'Tag updated successfully.');
        }

        return redirect()
            ->route('mer.blog-tags.edit', $tag->getKey())
            ->with('success_msg', 'Tag updated successfully.');
    }

    public function destroy(MerBlogTag $tag): RedirectResponse
    {
        $tag->delete();

        return redirect()
            ->route('mer.blog-tags.index')
            ->with('success_msg', 'Tag deleted successfully.');
    }

    public function reports(): View
    {
        $this->pageTitle('MER: Blog Tag Reports');

        return view('plugins/mer::blog-tags.reports');
    }

    protected function parentOptions(?int $ignoreId = null): array
    {
        $tags = MerBlogTag::query()
            ->select(['id', 'name', 'parent_id'])
            ->orderBy('name')
            ->get();

        $grouped = $tags->groupBy(fn (MerBlogTag $item) => (int) ($item->parent_id ?? 0));

        $options = ['' => '-- Không có --'];

        $walk = function (int $parentId, string $prefix = '') use (&$walk, &$options, $grouped, $ignoreId): void {
            /** @var Collection<int, MerBlogTag> $children */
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
            $normalized = 'tag';
        }

        $candidate = $normalized;
        $increment = 1;

        while (
            MerBlogTag::query()
                ->where('slug', $candidate)
                ->when($ignoreId, fn ($query) => $query->where('id', '!=', $ignoreId))
                ->exists()
        ) {
            $increment++;
            $candidate = $normalized . '-' . $increment;
        }

        return $candidate;
    }
}
