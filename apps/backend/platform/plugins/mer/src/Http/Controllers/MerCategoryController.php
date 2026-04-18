<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Http\Requests\MerCategoryRequest;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Models\MerCategoryActivityLog;
use Botble\Mer\Support\MerMediaStorage;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Str;

class MerCategoryController extends BaseController
{
    public function index()
    {
        $this->pageTitle('MER: Categories');

        return view('plugins/mer::categories.index');
    }

    public function create()
    {
        $this->pageTitle('MER: Create Category');
        return view('plugins/mer::categories.create');
    }

    public function store(MerCategoryRequest $request): RedirectResponse
    {
        $data = $request->validated();
        $slug = Str::slug($data['slug'] ?: $data['name']);
        $data['slug'] = MerCategory::makeUniqueSlug($slug);
        $data['order'] = $data['order'] ?? 0;
        $data['image_url'] = $this->normalizeOptionalMediaPath($data['image_url'] ?? null);

        $category = MerCategory::query()->create($data);
        MerCategory::syncProductCategoryMirror((int) $category->id);

        $this->logAction($category->id, 'created', "Category '{$category->name}' created", $request->ip());

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer.categories.index')
                ->with('success_msg', 'Category created successfully.');
        }

        return redirect()->route('mer.categories.edit', $category->getKey())
            ->with('success_msg', 'Category created successfully.');
    }

    public function edit(MerCategory $category)
    {
        $this->pageTitle('MER: Edit Category');
        return view('plugins/mer::categories.edit', compact('category'));
    }

    public function update(MerCategoryRequest $request, MerCategory $category): RedirectResponse
    {
        $data = $request->validated();
        $slug = Str::slug($data['slug'] ?: $data['name']);
        $data['slug'] = MerCategory::makeUniqueSlug($slug, (int) $category->getKey());
        $data['order'] = $data['order'] ?? 0;
        $data['image_url'] = $this->normalizeOptionalMediaPath($data['image_url'] ?? null);

        $category->fill($data)->save();
        MerCategory::syncProductCategoryMirror((int) $category->id);

        $this->logAction($category->id, 'updated', "Category '{$category->name}' updated", $request->ip());

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer.categories.index')
                ->with('success_msg', 'Category updated successfully.');
        }

        return redirect()->route('mer.categories.edit', $category->getKey())
            ->with('success_msg', 'Category updated successfully.');
    }

    public function destroy(MerCategory $category): RedirectResponse
    {
        $this->logAction($category->id, 'deleted', "Category '{$category->name}' deleted", request()->ip());
        MerCategory::deleteProductCategoryMirror((int) $category->id);
        $category->delete();

        return redirect()->route('mer.categories.index')
            ->with('success_msg', 'Category deleted successfully.');
    }

    private function logAction(int $categoryId, string $action, string $description, ?string $ip): void
    {
        MerCategoryActivityLog::query()->create([
            'category_id'  => $categoryId,
            'action'       => $action,
            'description'  => $description,
            'ip_address'   => $ip,
            'performed_by' => auth()->id(),
        ]);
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
}
