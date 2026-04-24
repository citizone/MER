<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Http\Requests\MerProductRequest;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerProductActivityLog;
use Botble\Mer\Models\MerProductCategory;
use Botble\Mer\Support\MerProductImageHelper;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class MerProductCategoryController extends BaseController
{
    public function index()
    {
        $this->pageTitle('Products');
        MerCategory::syncAllProductCategoryMirrors();

        return view('plugins/mer::product-categories.index');
    }

    public function create()
    {
        $this->pageTitle('Create Product');

        $product = new MerProduct();
        $categoryOptions = $this->getCategoryOptions();

        return view('plugins/mer::product-categories.create', compact('product', 'categoryOptions'));
    }

    public function store(MerProductRequest $request)
    {
        $data = $request->validated();
        $data = $this->applyUploadedMedia($request, $data);
        $data = $this->preparePayload($data);
        $data = $this->sanitizeProductPayload($data);

        if ($this->productTableHasColumn('last_price_update_at')) {
            $data['last_price_update_at'] = now();
        }
        MerCategory::syncProductCategoryMirror($data['category_id'] ?? null);

        $product = MerProduct::query()->create($data);

        MerProductActivityLog::log('created', (int) $product->id, 'Product created by admin');

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer.products.index')
                ->with('success_msg', 'Product created successfully');
        }

        return redirect()->route('mer.products.edit', $product->id)
            ->with('success_msg', 'Product created successfully');
    }

    public function edit(MerProduct $product_category)
    {
        $product = $product_category;

        $this->pageTitle('Edit Product: ' . $product->name);

        $categoryOptions = $this->getCategoryOptions();

        return view('plugins/mer::product-categories.edit', compact('product', 'categoryOptions'));
    }

    public function update(MerProductRequest $request, MerProduct $product_category)
    {
        $data = $request->validated();
        $data = $this->applyUploadedMedia($request, $data, $product_category);
        $data = $this->preparePayload($data, (int) $product_category->id);
        $data = $this->sanitizeProductPayload($data);

        if ($this->hasPriceChanged($product_category, $data) && $this->productTableHasColumn('last_price_update_at')) {
            $data['last_price_update_at'] = now();
        }

        MerCategory::syncProductCategoryMirror($data['category_id'] ?? null);

        $product_category->update($data);

        MerProductActivityLog::log('updated', (int) $product_category->id, 'Product updated by admin');

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer.products.index')
                ->with('success_msg', 'Product updated successfully');
        }

        return redirect()->route('mer.products.edit', $product_category->id)
            ->with('success_msg', 'Product updated successfully');
    }

    public function destroy(MerProduct $product_category)
    {
        MerProductActivityLog::log('deleted', (int) $product_category->id, 'Product deleted by admin');

        $product_category->delete();

        return $this
            ->httpResponse()
            ->setMessage('Product deleted successfully');
    }

    public function logs(Request $request)
    {
        $this->pageTitle('Product Activity Logs');

        $query = MerProductActivityLog::query()
            ->with(['product' => fn ($relation) => $relation->withTrashed()])
            ->orderByDesc('created_at');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', $action);
        }

        if ($dateFrom = $request->input('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->input('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('description', 'like', '%' . $search . '%')
                    ->orWhere('action', 'like', '%' . $search . '%')
                    ->orWhere('user_type', 'like', '%' . $search . '%')
                    ->orWhereHas('product', function (Builder $productQuery) use ($search): void {
                        $productQuery
                            ->withTrashed()
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('slug', 'like', '%' . $search . '%')
                            ->orWhere('sku', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalLogs = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalLogs);
        $logs = $query->paginate($perPage)->withQueryString();

        $actions = MerProductActivityLog::query()
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action');

        $merPage = [
            'title' => 'Product Activity Logs',
            'subtitle' => 'Theo dõi toàn bộ thay đổi sản phẩm để kiểm soát chất lượng dữ liệu catalog và truy vết nhanh lỗi vận hành.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog Hub'],
                ['label' => 'Product Activity Logs'],
            ],
            'stats' => [
                [
                    'label' => 'Total logs',
                    'value' => number_format((int) MerProductActivityLog::query()->count()),
                    'icon' => 'ti ti-history',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Created',
                    'value' => number_format((int) MerProductActivityLog::query()->where('action', 'created')->count()),
                    'icon' => 'ti ti-plus',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Updated',
                    'value' => number_format((int) MerProductActivityLog::query()->where('action', 'updated')->count()),
                    'icon' => 'ti ti-edit',
                    'tone' => 'info',
                ],
                [
                    'label' => 'Deleted',
                    'value' => number_format((int) MerProductActivityLog::query()->where('action', 'deleted')->count()),
                    'icon' => 'ti ti-trash',
                    'tone' => 'danger',
                ],
            ],
            'filter_title' => 'Product log filters',
            'filter_hint' => 'Lọc theo action, thời gian và từ khóa sản phẩm để điều tra nhanh bản ghi liên quan.',
        ];

        return view('plugins/mer::product-categories.logs', compact('logs', 'actions', 'totalLogs', 'merPage'));
    }

    public function reports()
    {
        $this->pageTitle('Product Reports');

        $period = (int) request()->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();

        $stats = [
            'total' => MerProduct::query()->count(),
            'published' => MerProduct::query()->where('status', 'published')->count(),
            'draft' => MerProduct::query()->where('status', 'draft')->count(),
            'pending' => MerProduct::query()->where('status', 'pending')->count(),
            'featured' => MerProduct::query()->where('is_featured', true)->count(),
            'in_stock' => MerProduct::query()->where('quantity', '>', 0)->count(),
            'out_of_stock' => MerProduct::query()->where('quantity', '<=', 0)->count(),
            'new_in_period' => MerProduct::query()->where('created_at', '>=', $startDate)->count(),
        ];

        $creationTrend = MerProduct::query()
            ->selectRaw('DATE(created_at) as date, COUNT(*) as total')
            ->where('created_at', '>=', $startDate)
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $activitySummary = MerProductActivityLog::query()
            ->selectRaw('action, COUNT(*) as total')
            ->where('created_at', '>=', $startDate)
            ->groupBy('action')
            ->orderByDesc('total')
            ->get();

        $recentProducts = MerProduct::query()
            ->select([
                'id',
                'name',
                'slug',
                'sku',
                'price',
                'sale_price',
                'quantity',
                'category_id',
                'status',
                'is_featured',
                'created_at',
            ])
            ->with('category:id,name')
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        return view('plugins/mer::product-categories.reports', compact(
            'stats',
            'creationTrend',
            'activitySummary',
            'recentProducts',
            'period'
        ));
    }

    public function settings()
    {
        $this->pageTitle('Product Settings');

        $settings = [
            'mer_product_category_auto_approve' => setting('mer_product_category_auto_approve', true),
            'mer_product_category_default_status' => setting('mer_product_category_default_status', 'published'),
            'mer_product_category_enable_featured' => setting('mer_product_category_enable_featured', true),
            'mer_product_category_logs_retention_days' => setting('mer_product_category_logs_retention_days', 90),
        ];

        return view('plugins/mer::product-categories.settings', compact('settings'));
    }

    public function updateSettings(Request $request)
    {
        $validated = $request->validate([
            'mer_product_category_auto_approve' => 'nullable|boolean',
            'mer_product_category_default_status' => 'required|in:published,draft,pending',
            'mer_product_category_enable_featured' => 'nullable|boolean',
            'mer_product_category_logs_retention_days' => 'required|integer|min:1|max:365',
        ]);

        foreach ($validated as $key => $value) {
            setting()->set($key, $value);
        }

        setting()->save();

        return redirect()->back()->with('success_msg', 'Settings updated successfully');
    }

    protected function getCategoryOptions(): array
    {
        MerCategory::syncAllProductCategoryMirrors();

        $categories = MerCategory::query()
            ->select(['id', 'name'])
            ->orderBy('name')
            ->get();

        $options = ['' => '-- No Category --'];

        foreach ($categories as $category) {
            $options[$category->id] = $category->name;
        }

        return $options;
    }

    protected function resolvePerPage(Request $request, int $total, int $default = 10, int $max = 500): int
    {
        $raw = strtolower(trim((string) $request->input('per_page', $default)));

        if ($raw === 'all') {
            return max(1, $total);
        }

        $perPage = (int) $raw;

        if ($perPage <= 0) {
            return $default;
        }

        return min($perPage, $max);
    }

    protected function makeUniqueSlug(string $slug, ?int $ignoreId = null): string
    {
        $originalSlug = $slug;
        $counter = 1;

        while (MerProduct::where('slug', $slug)
            ->when($ignoreId, fn ($q) => $q->where('id', '!=', $ignoreId))
            ->exists()) {
            $slug = $originalSlug . '-' . $counter++;
        }

        return $slug;
    }

    protected function preparePayload(array $data, ?int $ignoreId = null): array
    {
        $data['slug'] = $data['slug'] ?: Str::slug((string) $data['name']);
        $data['slug'] = $this->makeUniqueSlug((string) $data['slug'], $ignoreId);
        $data['is_featured'] = (bool) ($data['is_featured'] ?? false);
        $data['quantity'] = (int) ($data['quantity'] ?? 0);
        $data['order'] = (int) ($data['order'] ?? 0);
        $data['image_media_file_id'] = null;
        unset($data['image_media_file_ids']);

        $images = array_values(array_filter((array) ($data['images'] ?? []), fn ($path) => filled($path)));

        if (empty($data['image']) && ! empty($images)) {
            $data['image'] = $images[0];
        }

        $data['images'] = $images ?: null;

        return $data;
    }

    protected function applyUploadedMedia(Request $request, array $data, ?MerProduct $product = null): array
    {
        if (! array_key_exists('images', $data) && $product) {
            $data['images'] = is_array($product->images) ? $product->images : [];
        }

        if ($request->hasFile('image_file')) {
            $imageFile = $request->file('image_file');

            if ($imageFile instanceof UploadedFile) {
                $prefix = (string) ($data['slug'] ?? $data['name'] ?? 'product');
                $data['image'] = MerProductImageHelper::storeUploadedFile($imageFile, $prefix);
            }
        }

        if ($request->hasFile('gallery_files')) {
            $galleryImages = array_values(array_filter((array) ($data['images'] ?? []), fn ($path) => filled($path)));
            $galleryFiles = $request->file('gallery_files', []);

            if (! is_array($galleryFiles)) {
                $galleryFiles = [$galleryFiles];
            }

            $prefix = (string) ($data['slug'] ?? $data['name'] ?? 'product');

            foreach ($galleryFiles as $galleryFile) {
                if (! $galleryFile instanceof UploadedFile) {
                    continue;
                }

                $galleryImages[] = MerProductImageHelper::storeUploadedFile($galleryFile, $prefix);
            }

            $data['images'] = array_values(array_unique($galleryImages));
        }

        return $data;
    }

    protected function hasPriceChanged(MerProduct $product, array $data): bool
    {
        if (! array_key_exists('price', $data) && ! array_key_exists('sale_price', $data)) {
            return false;
        }

        $currentPrice = $this->normalizePriceValue($product->price);
        $nextPrice = array_key_exists('price', $data)
            ? $this->normalizePriceValue($data['price'])
            : $currentPrice;

        $currentSalePrice = $this->normalizePriceValue($product->sale_price);
        $nextSalePrice = array_key_exists('sale_price', $data)
            ? $this->normalizePriceValue($data['sale_price'])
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
}
