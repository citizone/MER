<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Ads\Models\Ads;
use Botble\Mer\Http\Controllers\DocV2Controller;
use Botble\AuditLog\Models\AuditHistory;
use Botble\Blog\Models\Category;
use Botble\Blog\Models\Post;
use Botble\Blog\Models\Tag;
use Botble\Contact\Models\Contact;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Currency;
use Botble\Ecommerce\Models\Customer;
use Botble\Ecommerce\Models\Discount;
use Botble\Ecommerce\Models\FlashSale;
use Botble\Ecommerce\Models\Invoice;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\OrderAddress;
use Botble\Ecommerce\Models\OrderHistory;
use Botble\Ecommerce\Models\OrderProduct;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductCollection;
use Botble\Ecommerce\Models\ProductTag;
use Botble\Ecommerce\Models\Review;
use Botble\Ecommerce\Models\ShippingRule;
use Botble\Ecommerce\Models\Tax;
use Botble\Faq\Models\Faq;
use Botble\Location\Models\City;
use Botble\Location\Models\State;
use Botble\Mer\Models\MerApiEndpoint;
use Botble\Mer\Models\MerApiKey;
use Botble\Mer\Models\MerApiLog;
use Botble\Mer\Models\ScrapeLog;
use Botble\Mer\Models\ScrapeSource;
use Botble\Newsletter\Models\Newsletter;
use Botble\Setting\Supports\SettingStore;
use Botble\SimpleSlider\Models\SimpleSlider;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;

class ApiV2Controller extends Controller
{
    public static function getApiPaginationLimit(Request $request, int $fallbackDefault = 20, int $fallbackMax = 200): int
    {
        $default = (int) setting('mer_api_default_limit', setting('mer_default_items_per_page', $fallbackDefault));
        if ($default <= 0) {
            $default = $fallbackDefault;
        }

        $max = (int) setting('mer_api_max_limit', setting('mer_max_query_limit', $fallbackMax));
        if ($max <= 0) {
            $max = $fallbackMax;
        }

        $val = $request->input('limit', $request->input('per_page', $default));
        $limit = is_numeric($val) ? (int) $val : $default;

        if ($limit <= 0) {
            $limit = $default;
        }

        return min($limit, $max);
    }

    public function index(): JsonResponse
    {
        MerApiEndpoint::ensureTableAndDefaults();

        $baseUrl = request()->schemeAndHttpHost();
        $prefix = request()->is('api/v2*') ? '/api/v2' : '';

        $endpoints = MerApiEndpoint::query()
            ->where('is_active', true)
            ->orderBy('group')
            ->orderBy('path')
            ->get();

        $grouped = [];
        foreach ($endpoints as $ep) {
            $grouped[$ep->group][] = [
                'name' => $ep->name,
                'method' => $ep->method,
                'path' => $ep->path,
                'url' => $baseUrl.$prefix.$ep->path,
                'description' => $ep->description,
                'permission' => $ep->permission,
                'rate_limit' => $ep->rate_limit,
                'parameters' => $ep->parameters,
                'response_sample' => $ep->response_sample,
            ];
        }

        return response()->json([
            'status' => 'success',
            'system' => 'MER RESTful API Engine',
            'version' => 'v2.0.0',
            'documentation_url' => url('/docs/v2'),
            'total_endpoints' => $endpoints->count(),
            'endpoints_by_group' => $grouped,
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    public function dashboard(): JsonResponse
    {
        $totalRequests = MerApiLog::query()->count();
        $successRequests = MerApiLog::query()->where('status_code', '>=', 200)->where('status_code', '<', 300)->count();
        $clientErrors = MerApiLog::query()->where('status_code', '>=', 400)->where('status_code', '<', 500)->count();
        $serverErrors = MerApiLog::query()->where('status_code', '>=', 500)->count();
        $avgResponseTime = round((float) MerApiLog::query()->avg('response_time'), 2);

        $recentRequests = MerApiLog::query()
            ->orderByDesc('id')
            ->limit(10)
            ->get(['id', 'method', 'path', 'status_code', 'response_time', 'ip_address', 'created_at']);

        $topEndpoints = MerApiLog::query()
            ->select('path', DB::raw('count(*) as count'))
            ->groupBy('path')
            ->orderByDesc('count')
            ->limit(5)
            ->get();

        $activeApiKeys = MerApiKey::query()->where('status', 'active')->count();

        $ecosystemStats = [
            'products' => class_exists(Product::class) ? Product::query()->count() : 0,
            'categories' => class_exists(ProductCategory::class) ? ProductCategory::query()->count() : 0,
            'orders' => class_exists(Order::class) ? Order::query()->count() : 0,
            'customers' => class_exists(Customer::class) ? Customer::query()->count() : 0,
            'brands' => class_exists(Brand::class) ? Brand::query()->count() : 0,
            'posts' => class_exists(Post::class) ? Post::query()->count() : 0,
            'contacts' => class_exists(Contact::class) ? Contact::query()->count() : 0,
            'newsletters' => class_exists(Newsletter::class) ? Newsletter::query()->count() : 0,
            'faqs' => class_exists(Faq::class) ? Faq::query()->count() : 0,
            'sliders' => class_exists(SimpleSlider::class) ? SimpleSlider::query()->count() : 0,
        ];

        return response()->json([
            'status' => 'success',
            'data' => [
                'metrics' => [
                    'total_requests' => $totalRequests,
                    'success_requests' => $successRequests,
                    'client_errors' => $clientErrors,
                    'server_errors' => $serverErrors,
                    'avg_response_time_ms' => $avgResponseTime,
                    'active_api_keys' => $activeApiKeys,
                ],
                'ecosystem' => $ecosystemStats,
                'top_endpoints' => $topEndpoints,
                'recent_requests' => $recentRequests,
            ],
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    // ── 1. Content Scrapers API ──
    public function getScrapers(Request $request): JsonResponse
    {
        $query = ScrapeSource::query()
            ->withCount(['logs as total_scraped' => fn ($q) => $q->where('status', 'success')]);

        if ($request->has('is_active')) {
            $query->where('is_active', $request->boolean('is_active'));
        }

        $scrapers = $query->orderByDesc('id')->paginate($request->input('per_page', 20));

        return response()->json([
            'status' => 'success',
            'data' => $scrapers,
        ]);
    }

    public function createScraper(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'url' => ['required', 'url', 'max:500'],
            'selector_list' => ['nullable', 'string'],
            'selector_title' => ['nullable', 'string'],
            'selector_content' => ['nullable', 'string'],
            'selector_image' => ['nullable', 'string'],
            'selector_description' => ['nullable', 'string'],
            'category_id' => ['nullable', 'integer'],
            'scrape_interval_minutes' => ['required', 'integer', 'min:1'],
            'max_posts_per_run' => ['nullable', 'integer', 'min:1', 'max:50'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $validated['is_active'] = $request->boolean('is_active', true);
        $source = ScrapeSource::create($validated);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_scraper_source_success'),
            'data' => $source,
        ], 201);
    }

    public function getScraper(int $id): JsonResponse
    {
        $source = ScrapeSource::withCount('logs')->findOrFail($id);

        return response()->json([
            'status' => 'success',
            'data' => $source,
        ]);
    }

    public function updateScraper(int $id, Request $request): JsonResponse
    {
        $source = ScrapeSource::findOrFail($id);
        $source->update($request->all());

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_scraper_source_success'),
            'data' => $source,
        ]);
    }

    public function deleteScraper(int $id): JsonResponse
    {
        $source = ScrapeSource::findOrFail($id);
        $source->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_scraper_source_success'),
        ]);
    }

    public function runScraper(int $id): JsonResponse
    {
        $source = ScrapeSource::findOrFail($id);
        @set_time_limit(0);

        Artisan::call('mer:scrape', [
            '--source' => $source->id,
            '--force' => true,
        ]);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.trigger_scraper_source_success', ['name' => $source->name]),
            'output' => Artisan::output(),
        ]);
    }

    public function getScrapeLogs(Request $request): JsonResponse
    {
        $query = ScrapeLog::query()->orderByDesc('id');

        if ($request->filled('source_id')) {
            $query->where('source_id', $request->input('source_id'));
        }

        if ($request->filled('status')) {
            $query->where('status', $request->input('status'));
        }

        $logs = $query->paginate($request->input('per_page', 25));

        return response()->json([
            'status' => 'success',
            'data' => $logs,
        ]);
    }

    public function clearScrapeLogs(): JsonResponse
    {
        ScrapeLog::truncate();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.clear_scraper_logs_success'),
        ]);
    }

    // ── 2. Categories & Import/Export API ──
    public function getCategories(Request $request): JsonResponse
    {
        if (! class_exists(ProductCategory::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $isFlat = $request->boolean('flat', false);

        if ($isFlat) {
            $categories = ProductCategory::query()
                ->select(['id', 'name', 'slug', 'parent_id', 'order', 'image', 'status'])
                ->withCount('products')
                ->orderBy('parent_id')
                ->orderBy('order')
                ->get();
        } else {
            $categories = ProductCategory::query()
                ->where('parent_id', 0)
                ->orWhereNull('parent_id')
                ->withCount('products')
                ->with(['children' => fn ($q) => $q->with('children')->withCount('products')])
                ->orderBy('order')
                ->get();
        }

        return response()->json([
            'status' => 'success',
            'total' => ProductCategory::query()->count(),
            'data' => $categories,
        ]);
    }

    public function getCategory($id): JsonResponse
    {
        $category = null;
        if (is_numeric($id)) {
            $category = ProductCategory::query()
                ->where('id', (int) $id)
                ->with(['children'])
                ->first();
        }

        if (! $category) {
            $category = ProductCategory::query()
                ->where('slug', $id)
                ->with(['children'])
                ->first();
        }

        if (! $category && class_exists(Slug::class)) {
            $slugItem = Slug::query()
                ->where('key', $id)
                ->where('reference_type', ProductCategory::class)
                ->first();
            if ($slugItem) {
                $category = ProductCategory::query()
                    ->where('id', $slugItem->reference_id)
                    ->with(['children'])
                    ->first();
            }
        }

        if (! $category) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.category_not_found_with_id', ['id' => $id]),
            ], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $category,
        ]);
    }

    public function importCategories(Request $request): JsonResponse
    {
        @set_time_limit(0);
        $params = [];
        if ($request->boolean('dump_db')) {
            $params['--dump-db'] = true;
        }

        Artisan::call('mer:import-categories', $params);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.import_category_tree_success'),
            'output' => Artisan::output(),
        ]);
    }

    public function exportCategories(): JsonResponse
    {
        $categories = ProductCategory::query()
            ->where('parent_id', 0)
            ->orWhereNull('parent_id')
            ->with(['children' => fn ($q) => $q->with('children')])
            ->orderBy('order')
            ->get();

        return response()->json([
            'status' => 'success',
            'system' => 'linhkienanhmap.shop',
            'exported_at' => now()->toIso8601String(),
            'total' => ProductCategory::query()->count(),
            'categories' => $categories,
        ]);
    }

    public function createCategory(Request $request): JsonResponse
    {
        if (! class_exists(ProductCategory::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'parent_id' => ['nullable', 'integer'],
            'description' => ['nullable', 'string'],
            'order' => ['nullable', 'integer'],
            'status' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
            'is_featured' => ['nullable', 'boolean'],
            'slug' => ['nullable', 'string'],
        ]);

        $slugName = $validated['slug'] ?? null;
        unset($validated['slug']);

        $category = ProductCategory::create($validated);

        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($category, $slugName ?: $category->name);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_category_success'),
            'data' => $category->fresh(),
        ], 201);
    }

    public function updateCategory($id, Request $request): JsonResponse
    {
        if (! class_exists(ProductCategory::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $category = ProductCategory::find($id);
        if (! $category) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.category_not_found', ['id' => $id])], 404);
        }

        $data = $request->only(['name', 'parent_id', 'description', 'order', 'status', 'image', 'is_featured']);
        $category->update(array_filter($data, fn ($v) => $v !== null));

        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($category, $request->input('slug'));
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_category_success'),
            'data' => $category->fresh(['children']),
        ]);
    }

    public function deleteCategory($id): JsonResponse
    {
        if (! class_exists(ProductCategory::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $category = ProductCategory::find($id);
        if (! $category) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.category_not_found', ['id' => $id])], 404);
        }

        ProductCategory::query()->where('parent_id', $category->id)->update(['parent_id' => $category->parent_id ?: 0]);
        $category->products()->detach();
        $category->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_category_success'),
        ]);
    }

    // ── 3. Products & Inventory API ──
    public function getProducts(Request $request): JsonResponse
    {
        if (! class_exists(Product::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.ecommerce_not_installed')], 404);
        }

        $query = Product::query()->with(['categories:id,name,slug', 'brand:id,name']);
        if (! $request->attributes->get('mer_api_catalog_manager')) {
            $query->where('status', 'published')->where('is_variation', 0);
        }

        if ($search = $request->input('search')) {
            $query->where('name', 'LIKE', "%{$search}%");
        }

        if ($cat = ($request->input('category') ?: $request->input('category_slug') ?: $request->input('category_id'))) {
            $query->whereHas('categories', function ($q) use ($cat) {
                if (is_numeric($cat)) {
                    $q->where('ec_product_categories.id', (int) $cat);
                } else {
                    $q->where(function ($sq) use ($cat) {
                        $sq->where('slug', $cat)
                            ->orWhere('name', 'LIKE', "%{$cat}%")
                            ->orWhereHas('slugable', fn ($s) => $s->where('key', $cat));
                    });
                }
            });
        }

        if ($minPrice = $request->input('min_price')) {
            $query->where('price', '>=', (float) $minPrice);
        }
        if ($maxPrice = $request->input('max_price')) {
            $query->where('price', '<=', (float) $maxPrice);
        }

        $orderBy = $request->input('order_by', 'default');
        if ($orderBy === 'price-asc') {
            $query->orderBy('price', 'asc');
        } elseif ($orderBy === 'price-dec' || $orderBy === 'price-desc') {
            $query->orderBy('price', 'desc');
        } elseif ($orderBy === 'rating') {
            $query->orderByDesc('views');
        } elseif ($orderBy === 'new') {
            $query->orderByDesc('created_at');
        } else {
            $query->orderByDesc('id');
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $products = $query->paginate($perPage);

        $products->getCollection()->transform(function ($product) {
            $product->uuid = $product->uuid ?? null;
            $product->reference_id = $product->uuid ?: (string) $product->id;
            $product->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($product);
            $product->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($product);
            return $product;
        });

        return response()->json([
            'status' => 'success',
            'data' => $products,
        ]);
    }

    public function getProduct($id, Request $request): JsonResponse
    {
        $query = Product::query()->with(['categories', 'brand', 'tags', 'slugable']);
        if (! $request->attributes->get('mer_api_catalog_manager')) {
            $query->where('status', 'published')->where('is_variation', 0);
        }
        if (is_numeric($id)) {
            $query->where('id', (int) $id);
        } elseif (Str::isUuid($id)) {
            $query->where('uuid', (string) $id);
        } else {
            $query->where(fn ($query) => $query->where('slug', $id)->orWhereHas('slugable', fn ($slug) => $slug->where('key', $id)));
        }
        $product = $query->first();

        if (! $product) {
            return response()->json([
                'status' => 'error',
                'message' => trans('plugins/mer::mer.product_not_found_with_id', ['id' => $id]),
            ], 404);
        }

        $product->uuid = $product->uuid ?? null;
        $product->reference_id = $product->uuid ?: (string) $product->id;
        $product->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($product);
        $product->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($product);

        return response()->json([
            'status' => 'success',
            'data' => $product,
        ]);
    }

    public function scrapeShopcom(Request $request): JsonResponse
    {
        @set_time_limit(0);
        Artisan::call('mer:scrape-shopcom', ['--force' => true]);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.scrape_shopcom_completed'),
            'output' => Artisan::output(),
        ]);
    }

    public function syncProductsGallery(Request $request): JsonResponse
    {
        @set_time_limit(0);
        $params = [];
        if ($request->boolean('force_image')) {
            $params['--force-image'] = true;
        }
        if ($request->boolean('all')) {
            $params['--all'] = true;
        }

        Artisan::call('mer:sync-products', $params);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.sync_media_seo_completed'),
            'output' => Artisan::output(),
        ]);
    }

    public function updateInventory(Request $request): JsonResponse
    {
        $quantity = (int) $request->input('quantity', 1000000);
        $status = $request->input('status', 'in_stock');
        $params = [
            '--quantity' => $quantity,
            '--status' => $status,
        ];
        if ($request->boolean('backorder') || $status === 'on_backorder') {
            $params['--backorder'] = true;
        }

        Artisan::call('mer:update-all-inventory', $params);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_all_inventory_completed', ['quantity' => $quantity]),
            'output' => Artisan::output(),
        ]);
    }

    public function createProduct(Request $request): JsonResponse
    {
        if (! class_exists(Product::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'sku' => ['nullable', 'string', 'max:100'],
            'price' => ['nullable', 'numeric'],
            'sale_price' => ['nullable', 'numeric'],
            'quantity' => ['nullable', 'integer'],
            'description' => ['nullable', 'string'],
            'content' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
            'images' => ['nullable', 'array'],
            'brand_id' => ['nullable', 'integer'],
            'categories' => ['nullable', 'array'],
            'tags' => ['nullable', 'array'],
            'collections' => ['nullable', 'array'],
            'is_featured' => ['nullable', 'boolean'],
            'slug' => ['nullable', 'string'],
        ]);

        $categories = $validated['categories'] ?? [];
        $tags = $validated['tags'] ?? [];
        $collections = $validated['collections'] ?? [];
        $slugName = $validated['slug'] ?? null;
        unset($validated['categories'], $validated['tags'], $validated['collections'], $validated['slug']);

        $product = Product::create($validated);

        if (! empty($categories)) {
            $product->categories()->sync((array) $categories);
        }
        if (! empty($tags)) {
            $product->tags()->sync((array) $tags);
        }
        if (! empty($collections)) {
            $product->productCollections()->sync((array) $collections);
        }

        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($product, $slugName ?: $product->name);
        }

        // Lưu thông tin Meta Box SEO (Task 3.2 & 3.3)
        $seoInput = $request->only(['seo_title', 'seo_description', 'canonical_url', 'robots', 'seo_image', 'seo_meta']);
        if (! empty($seoInput['seo_meta']) && is_array($seoInput['seo_meta'])) {
            $seoInput = array_merge($seoInput, $seoInput['seo_meta']);
        }
        \Botble\Mer\Services\MerSeoService::saveSeoMetadata($product, $seoInput);

        $fresh = $product->fresh(['categories', 'brand', 'tags']);
        $fresh->uuid = $fresh->uuid ?? null;
        $fresh->reference_id = $fresh->uuid ?: (string) $fresh->id;
        $fresh->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($fresh);
        $fresh->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($fresh);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_product_success'),
            'data' => $fresh,
        ], 201);
    }

    public function updateProduct($id, Request $request): JsonResponse
    {
        if (! class_exists(Product::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $product = is_numeric($id) ? Product::find($id) : (Str::isUuid($id) ? Product::where('uuid', $id)->first() : Product::where('slug', $id)->first());
        if (! $product) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.product_not_found', ['id' => $id])], 404);
        }

        $fillables = [
            'name', 'sku', 'price', 'sale_price', 'quantity', 'description', 'content',
            'status', 'image', 'images', 'brand_id', 'is_featured', 'stock_status',
            'with_storehouse_management', 'weight', 'length', 'wide', 'height'
        ];
        $data = $request->only($fillables);
        $product->update(array_filter($data, fn ($v) => $v !== null));

        if ($request->has('categories')) {
            $product->categories()->sync((array) $request->input('categories'));
        }
        if ($request->has('tags')) {
            $product->tags()->sync((array) $request->input('tags'));
        }
        if ($request->has('collections')) {
            $product->productCollections()->sync((array) $request->input('collections'));
        }

        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($product, $request->input('slug'));
        }

        // Lưu thông tin Meta Box SEO (Task 3.2 & 3.3)
        $seoInput = $request->only(['seo_title', 'seo_description', 'canonical_url', 'robots', 'seo_image', 'seo_meta']);
        if (! empty($seoInput)) {
            if (! empty($seoInput['seo_meta']) && is_array($seoInput['seo_meta'])) {
                $seoInput = array_merge($seoInput, $seoInput['seo_meta']);
            }
            \Botble\Mer\Services\MerSeoService::saveSeoMetadata($product, $seoInput);
        }

        $fresh = $product->fresh(['categories', 'brand', 'tags', 'productCollections']);
        $fresh->uuid = $fresh->uuid ?? null;
        $fresh->reference_id = $fresh->uuid ?: (string) $fresh->id;
        $fresh->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($fresh);
        $fresh->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($fresh);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_product_success'),
            'data' => $fresh,
        ]);
    }

    public function deleteProduct($id): JsonResponse
    {
        if (! class_exists(Product::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $product = Product::find($id);
        if (! $product) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.product_not_found', ['id' => $id])], 404);
        }

        $product->categories()->detach();
        $product->tags()->detach();
        $product->productCollections()->detach();
        $product->delete();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.delete_product_success'),
        ]);
    }

    // ── Product Tags & Collections API ──
    public function getProductTags(Request $request): JsonResponse
    {
        if (! class_exists(ProductTag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = ProductTag::query();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $tags = $query->orderBy('name')->get();
        return response()->json(['status' => 'success', 'total' => $tags->count(), 'data' => $tags]);
    }

    public function getProductTag($id): JsonResponse
    {
        if (! class_exists(ProductTag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $tag = ProductTag::where('id', $id)->orWhere('slug', $id)->withCount('products')->first();
        if (! $tag) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.tag_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $tag]);
    }

    public function createProductTag(Request $request): JsonResponse
    {
        if (! class_exists(ProductTag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
        ]);

        $tag = ProductTag::create($validated);
        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($tag, $request->input('slug') ?: $tag->name);
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_tag_success'), 'data' => $tag], 201);
    }

    public function updateProductTag($id, Request $request): JsonResponse
    {
        if (! class_exists(ProductTag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $tag = ProductTag::find($id);
        if (! $tag) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.tag_not_found', ['id' => $id])], 404);
        }

        $tag->update(array_filter($request->only(['name', 'description', 'status']), fn ($v) => $v !== null));
        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($tag, $request->input('slug'));
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_tag_success'), 'data' => $tag]);
    }

    public function deleteProductTag($id): JsonResponse
    {
        if (! class_exists(ProductTag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $tag = ProductTag::find($id);
        if (! $tag) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.tag_not_found', ['id' => $id])], 404);
        }

        $tag->products()->detach();
        $tag->delete();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_tag_success')]);
    }

    public function getCollections(Request $request): JsonResponse
    {
        if (! class_exists(ProductCollection::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = ProductCollection::query();
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $collections = $query->withCount('products')->orderBy('name')->get();
        return response()->json(['status' => 'success', 'total' => $collections->count(), 'data' => $collections]);
    }

    public function getCollection($id): JsonResponse
    {
        if (! class_exists(ProductCollection::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $collection = ProductCollection::where('id', $id)->orWhere('slug', $id)->with(['products'])->first();
        if (! $collection) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.collection_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $collection]);
    }

    public function createCollection(Request $request): JsonResponse
    {
        if (! class_exists(ProductCollection::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
            'is_featured' => ['nullable', 'boolean'],
        ]);

        $collection = ProductCollection::create($validated);
        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($collection, $request->input('slug') ?: $collection->name);
        }

        if ($request->has('products')) {
            $collection->products()->sync((array) $request->input('products'));
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_collection_success'), 'data' => $collection], 201);
    }

    public function updateCollection($id, Request $request): JsonResponse
    {
        if (! class_exists(ProductCollection::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $collection = ProductCollection::find($id);
        if (! $collection) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.collection_not_found', ['id' => $id])], 404);
        }

        $collection->update(array_filter($request->only(['name', 'description', 'image', 'status', 'is_featured']), fn ($v) => $v !== null));
        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($collection, $request->input('slug'));
        }

        if ($request->has('products')) {
            $collection->products()->sync((array) $request->input('products'));
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_collection_success'), 'data' => $collection]);
    }

    public function deleteCollection($id): JsonResponse
    {
        if (! class_exists(ProductCollection::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $collection = ProductCollection::find($id);
        if (! $collection) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.collection_not_found', ['id' => $id])], 404);
        }

        $collection->products()->detach();
        $collection->delete();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_collection_success')]);
    }

    // ── 4. Cron Jobs API ──
    // ── 4. Cron Jobs API ──
    public function getCrons(): JsonResponse
    {
        $configs = app(\Botble\Mer\Services\CronManagerService::class)->getConfigs();
        $cronJobs = array_map(function ($job) {
            return [
                'id' => $job['id'],
                'name' => $job['name'],
                'command' => $job['command'],
                'is_enabled' => (bool) setting($job['enabled_key'], 0),
                'interval' => setting($job['interval_key'], $job['default_interval'] ?? 'hourly'),
            ];
        }, $configs);

        return response()->json([
            'status' => 'success',
            'data' => $cronJobs,
        ]);
    }

    public function runCron(string $id): JsonResponse
    {
        $res = app(\Botble\Mer\Services\CronManagerService::class)->runJob($id, false);

        return response()->json([
            'status' => ($res['success'] ?? false) ? 'success' : 'error',
            'message' => $res['message'] ?? '',
            'output' => $res['output'] ?? '',
        ], ($res['success'] ?? false) ? 200 : 400);
    }

    public function toggleCron(string $id, Request $request, SettingStore $settingStore): JsonResponse
    {
        $cronManager = app(\Botble\Mer\Services\CronManagerService::class);
        $job = $cronManager->getJobById($id);

        if (! $job) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_cron_job')], 404);
        }

        $enabled = $request->boolean('enabled');
        $interval = $request->input('interval');

        $settingStore->set($job['enabled_key'], $enabled ? 1 : 0);
        if ($interval) {
            $settingStore->set($job['interval_key'], $interval);
        }
        $settingStore->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_cron_status_success', ['id' => $id]),
            'is_enabled' => $enabled,
            'interval' => $interval,
        ]);
    }

    // ── Public Store Info API ──
    public function getStoreInfo(): JsonResponse
    {
        $currencies = [];
        if (\Illuminate\Support\Facades\Schema::hasTable('ec_currencies')) {
            $currencies = \Illuminate\Support\Facades\DB::table('ec_currencies')
                ->where('is_active', 1)
                ->orderBy('order')
                ->get();
        }

        $storeLocators = [];
        if (\Illuminate\Support\Facades\Schema::hasTable('ec_store_locators')) {
            $storeLocators = \Illuminate\Support\Facades\DB::table('ec_store_locators')
                ->orderByDesc('is_primary')
                ->get();
        }

        return response()->json([
            'status' => 'success',
            'data' => [
                'site_title' => setting('site_title', 'Linh Kiện Anh Mập - Máy Tính & Phụ Kiện'),
                'admin_email' => setting('admin_email', 'sales@linhkienanhmap.shop'),
                'hotline' => setting('hotline', '0909.123.456'),
                'address' => setting('address', 'TP. Hồ Chí Minh, Việt Nam'),
                'logo' => setting('logo', '/images/logo.png'),
                'favicon' => setting('favicon', '/images/icons/favicon.ico'),
                'social_links' => [
                    'facebook' => setting('facebook_url', 'https://facebook.com/linhkienanhmap'),
                    'youtube' => setting('youtube_url', 'https://youtube.com/@linhkienanhmap'),
                    'zalo' => setting('zalo_url', 'https://zalo.me/0909123456'),
                    'tiktok' => setting('tiktok_url', 'https://tiktok.com/@linhkienanhmap'),
                ],
                'currencies' => $currencies,
                'store_locators' => $storeLocators,
            ],
        ]);
    }

    // ── 5. Settings & Permissions API ──
    public function getSettings(): JsonResponse
    {
        return response()->json([
            'status' => 'success',
            'data' => [
                'api_subdomain' => setting('mer_api_subdomain', config('plugins.mer.general.api_subdomain')),
                'api_v2_enabled' => (bool) setting('mer_api_v2_enabled', 1),
                'cors_allowed_origins' => setting('mer_cors_allowed_origins', '*'),
                'cors_allowed_methods' => setting('mer_cors_allowed_methods', 'GET, POST, PUT, DELETE, OPTIONS'),
                'rate_limit_per_minute' => (int) setting('mer_rate_limit_per_minute', 60),
            ],
        ]);
    }

    public function saveSettings(Request $request, SettingStore $settingStore): JsonResponse
    {
        if ($request->has('mer_api_subdomain')) {
            $settingStore->set('mer_api_subdomain', $request->input('mer_api_subdomain'));
        }
        if ($request->has('mer_api_v2_enabled')) {
            $settingStore->set('mer_api_v2_enabled', $request->boolean('mer_api_v2_enabled') ? 1 : 0);
        }
        if ($request->has('mer_cors_allowed_origins')) {
            $settingStore->set('mer_cors_allowed_origins', $request->input('mer_cors_allowed_origins'));
        }
        $settingStore->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.settings_saved_success'),
        ]);
    }

    public function permissions(): JsonResponse
    {
        $keys = MerApiKey::query()
            ->select(['id', 'name', 'key', 'permissions', 'status', 'last_used_at', 'created_at'])
            ->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'total_keys' => $keys->count(),
                'keys' => $keys,
                'available_scopes' => [
                    'public' => trans('plugins/mer::mer.perm_public_desc'),
                    'read' => trans('plugins/mer::mer.perm_read_desc'),
                    'write' => trans('plugins/mer::mer.perm_write_desc'),
                    'delete' => trans('plugins/mer::mer.perm_delete_desc'),
                    'admin' => trans('plugins/mer::mer.perm_admin_desc'),
                ],
            ],
        ]);
    }

    // ── 6. Logs API ──
    public function logs(Request $request): JsonResponse
    {
        $limit = min((int) $request->input('limit', 20), 100);
        $logs = MerApiLog::query()->orderByDesc('id')->paginate($limit);

        return response()->json([
            'status' => 'success',
            'data' => $logs,
        ]);
    }

    public function clearLogs(): JsonResponse
    {
        MerApiLog::truncate();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.all_logs_cleared_success'),
        ]);
    }

    public function projectLogs(Request $request): JsonResponse
    {
        $logPath = storage_path('logs/laravel.log');
        if (! File::exists($logPath)) {
            return response()->json([
                'status' => 'success',
                'data' => ['lines' => [], 'file_size' => 0],
            ]);
        }

        $linesCount = min((int) $request->input('lines', 100), 500);
        $content = File::get($logPath);
        $allLines = explode("\n", $content);
        $sliced = array_slice($allLines, -$linesCount);

        return response()->json([
            'status' => 'success',
            'data' => [
                'file_size' => File::size($logPath),
                'lines' => array_values(array_filter($sliced)),
            ],
        ]);
    }

    public function clearProjectLogs(): JsonResponse
    {
        $logPath = storage_path('logs/laravel.log');
        if (File::exists($logPath)) {
            File::put($logPath, '');
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.project_log_cleared_success'),
        ]);
    }

    // ── 7. Ecommerce Plus API (Orders, Invoices, Customers, Brands, Reviews, Discounts, Flash Sales, Shipping, Taxes, Reports) ──
    public function getOrders(Request $request): JsonResponse
    {
        if (! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = Order::query()->with(['user', 'address', 'payment']);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($search = $request->input('search')) {
            $query->where('code', 'like', "%{$search}%");
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $orders = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $orders]);
    }

    public function createOrder(Request $request): JsonResponse
    {
        if (! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'user_id' => ['nullable', 'integer'],
            'amount' => ['required', 'numeric'],
            'tax_amount' => ['nullable', 'numeric'],
            'shipping_amount' => ['nullable', 'numeric'],
            'discount_amount' => ['nullable', 'numeric'],
            'sub_total' => ['nullable', 'numeric'],
            'coupon_code' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
            'customer_name' => ['nullable', 'string'],
            'customer_phone' => ['nullable', 'string'],
            'customer_email' => ['nullable', 'string'],
            'customer_address' => ['nullable', 'string'],
            'products' => ['nullable', 'array'],
        ]);

        $orderCode = 'ORD-' . strtoupper(Str::random(6));
        $subTotal = $validated['sub_total'] ?? ($validated['amount'] - ($validated['shipping_amount'] ?? 0) - ($validated['tax_amount'] ?? 0));

        $order = Order::create([
            'code' => $orderCode,
            'user_id' => $validated['user_id'] ?? 0,
            'amount' => $validated['amount'],
            'sub_total' => max($subTotal, 0),
            'tax_amount' => $validated['tax_amount'] ?? 0,
            'shipping_amount' => $validated['shipping_amount'] ?? 0,
            'discount_amount' => $validated['discount_amount'] ?? 0,
            'coupon_code' => $validated['coupon_code'] ?? null,
            'description' => $validated['description'] ?? null,
            'status' => $validated['status'] ?? 'pending',
            'is_confirmed' => true,
        ]);

        if (! empty($validated['customer_name']) || ! empty($validated['customer_phone'])) {
            if (class_exists(OrderAddress::class)) {
                OrderAddress::create([
                    'name' => $validated['customer_name'] ?? trans('plugins/mer::mer.retail_customer'),
                    'phone' => $validated['customer_phone'] ?? '',
                    'email' => $validated['customer_email'] ?? '',
                    'address' => $validated['customer_address'] ?? '',
                    'order_id' => $order->id,
                ]);
            }
        }

        if (! empty($validated['products']) && class_exists(OrderProduct::class)) {
            foreach ($validated['products'] as $prod) {
                OrderProduct::create([
                    'order_id' => $order->id,
                    'product_id' => $prod['product_id'] ?? 0,
                    'product_name' => $prod['product_name'] ?? (trans('plugins/mer::mer.product_prefix') . ($prod['product_id'] ?? '')),
                    'qty' => $prod['qty'] ?? 1,
                    'price' => $prod['price'] ?? 0,
                    'tax_amount' => $prod['tax_amount'] ?? 0,
                    'options' => $prod['options'] ?? [],
                ]);
            }
        }

        if (class_exists(OrderHistory::class)) {
            OrderHistory::create([
                'action' => 'create_order_from_api',
                'description' => trans('plugins/mer::mer.order_created_via_api'),
                'order_id' => $order->id,
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.create_order_success'),
            'data' => $order->fresh(['products', 'address']),
        ], 201);
    }

    public function getOrder($id): JsonResponse
    {
        if (! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $order = Order::query()
            ->where('id', $id)
            ->orWhere('code', $id)
            ->with(['products', 'user', 'address', 'histories', 'payment'])
            ->first();

        if (! $order) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.order_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $order]);
    }

    public function updateOrder($id, Request $request): JsonResponse
    {
        if (! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $order = Order::where('id', $id)->orWhere('code', $id)->first();
        if (! $order) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.order_not_found', ['id' => $id])], 404);
        }

        $fillables = ['status', 'description', 'is_confirmed', 'is_finished', 'payment_id'];
        $order->update(array_filter($request->only($fillables), fn ($v) => $v !== null));

        if (class_exists(OrderHistory::class)) {
            OrderHistory::create([
                'action' => 'update_order_from_api',
                'description' => trans('plugins/mer::mer.order_updated_via_api_prefix') . ($request->input('status') ?: 'status'),
                'order_id' => $order->id,
            ]);
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_order_success'),
            'data' => $order->fresh(['products', 'address', 'payment']),
        ]);
    }

    public function deleteOrder($id): JsonResponse
    {
        if (! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $order = Order::where('id', $id)->orWhere('code', $id)->first();
        if (! $order) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.order_not_found', ['id' => $id])], 404);
        }

        $order->update(['status' => 'canceled']);

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.cancel_order_success'),
        ]);
    }

    public function getInvoices(Request $request): JsonResponse
    {
        if (! class_exists(Invoice::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = Invoice::query()->with(['payment']);
        if ($search = $request->input('search')) {
            $query->where('code', 'like', "%{$search}%");
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $invoices = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $invoices]);
    }

    public function getInvoice($id): JsonResponse
    {
        if (! class_exists(Invoice::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $invoice = Invoice::where('id', $id)->orWhere('code', $id)->with(['items', 'payment'])->first();
        if (! $invoice) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invoice_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $invoice]);
    }

    public function createInvoice(Request $request): JsonResponse
    {
        if (! class_exists(Invoice::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'customer_name' => ['required', 'string', 'max:255'],
            'customer_email' => ['nullable', 'email', 'max:255'],
            'customer_phone' => ['nullable', 'string', 'max:30'],
            'amount' => ['required', 'numeric'],
            'sub_total' => ['nullable', 'numeric'],
            'tax_amount' => ['nullable', 'numeric'],
            'shipping_amount' => ['nullable', 'numeric'],
            'discount_amount' => ['nullable', 'numeric'],
            'status' => ['nullable', 'string'],
        ]);

        $code = 'INV-' . strtoupper(Str::random(8));
        $invoice = Invoice::create(array_merge($validated, [
            'code' => $code,
            'status' => $validated['status'] ?? 'pending',
            'created_at' => now(),
        ]));

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.invoice_created_success'), 'data' => $invoice], 201);
    }

    public function updateInvoice($id, Request $request): JsonResponse
    {
        if (! class_exists(Invoice::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $invoice = Invoice::find($id);
        if (! $invoice) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invoice_not_found', ['id' => $id])], 404);
        }

        $data = $request->only(['customer_name', 'customer_email', 'customer_phone', 'customer_address', 'amount', 'status', 'payment_id']);
        $invoice->update(array_filter($data, fn ($v) => $v !== null));

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.invoice_updated_success'), 'data' => $invoice]);
    }

    public function deleteInvoice($id): JsonResponse
    {
        if (! class_exists(Invoice::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $invoice = Invoice::find($id);
        if (! $invoice) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invoice_not_found', ['id' => $id])], 404);
        }

        $invoice->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.invoice_deleted_success')]);
    }

    public function getCustomers(Request $request): JsonResponse
    {
        if (! class_exists(Customer::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = Customer::query();

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $customers = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $customers]);
    }

    public function createCustomer(Request $request): JsonResponse
    {
        if (! class_exists(Customer::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:ec_customers,email'],
            'phone' => ['nullable', 'string', 'max:30'],
            'password' => ['nullable', 'string', 'min:6'],
            'status' => ['nullable', 'string'],
        ]);

        $password = ! empty($validated['password']) ? Hash::make($validated['password']) : Hash::make(Str::random(12));
        $customer = Customer::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone' => $validated['phone'] ?? null,
            'password' => $password,
            'status' => $validated['status'] ?? 'activated',
            'confirmed_at' => now(),
        ]);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_customer_success'), 'data' => $customer], 201);
    }

    public function getCustomer($id): JsonResponse
    {
        if (! class_exists(Customer::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $customer = Customer::query()
            ->where('id', $id)
            ->with(['addresses', 'orders' => fn ($q) => $q->orderByDesc('id')->limit(10)])
            ->first();

        if (! $customer) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.customer_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $customer]);
    }

    public function updateCustomer($id, Request $request): JsonResponse
    {
        if (! class_exists(Customer::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $customer = Customer::find($id);
        if (! $customer) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.customer_not_found', ['id' => $id])], 404);
        }

        $data = $request->only(['name', 'phone', 'avatar', 'status']);
        if ($request->filled('password')) {
            $data['password'] = Hash::make($request->input('password'));
        }

        $customer->update(array_filter($data, fn ($v) => $v !== null));

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_crm_customer_success'), 'data' => $customer]);
    }

    public function deleteCustomer($id): JsonResponse
    {
        if (! class_exists(Customer::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $customer = Customer::find($id);
        if (! $customer) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.customer_not_found', ['id' => $id])], 404);
        }

        $customer->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_customer_success')]);
    }

    public function getBrands(Request $request): JsonResponse
    {
        if (! class_exists(Brand::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = Brand::query();
        if (method_exists(Brand::class, 'products')) {
            $query->withCount('products');
        }
        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        $perPage = $request->input('per_page');
        if ($perPage && $perPage !== 'all') {
            $perPage = max(1, min((int) $perPage, 500));
            $paginator = $query->orderBy('name')->paginate($perPage);
            $brands = collect($paginator->items());
            $total = $paginator->total();
        } else {
            $brands = $query->orderBy('name')->get();
            $total = $brands->count();
        }

        $appUrl = rtrim((string) config('app.url', ''), '/');
        $brands->transform(function ($brand) use ($appUrl) {
            if (! empty($brand->logo)) {
                if (! str_starts_with($brand->logo, 'http://') && ! str_starts_with($brand->logo, 'https://')) {
                    if (class_exists(\Botble\Media\Facades\RvMedia::class)) {
                        $brand->logo = \Botble\Media\Facades\RvMedia::getImageUrl($brand->logo);
                    } else {
                        $path = ltrim($brand->logo, '/');
                        $brand->logo = str_starts_with($path, 'storage/')
                            ? "{$appUrl}/{$path}"
                            : "{$appUrl}/storage/{$path}";
                    }
                }
            }
            return $brand;
        });

        return response()->json(['status' => 'success', 'total' => $total, 'data' => $brands]);
    }

    public function getBrand($id): JsonResponse
    {
        if (! class_exists(Brand::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $brand = Brand::where('id', $id)->orWhere('slug', $id)->withCount('products')->first();
        if (! $brand) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.brand_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $brand]);
    }

    public function createBrand(Request $request): JsonResponse
    {
        if (! class_exists(Brand::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        if ($request->has('status') && is_array($request->input('status'))) {
            $statusVal = $request->input('status.value') ?? $request->input('status.label') ?? 'published';
            $request->merge(['status' => $statusVal]);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'website' => ['nullable', 'string'],
            'logo' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
            'order' => ['nullable', 'integer'],
            'is_featured' => ['nullable', 'boolean'],
        ]);

        $brand = Brand::create($validated);
        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($brand, $request->input('slug') ?: $brand->name);
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_brand_success'), 'data' => $brand], 201);
    }

    public function updateBrand($id, Request $request): JsonResponse
    {
        if (! class_exists(Brand::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $brand = Brand::find($id);
        if (! $brand) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.brand_not_found', ['id' => $id])], 404);
        }

        if ($request->has('status') && is_array($request->input('status'))) {
            $statusVal = $request->input('status.value') ?? $request->input('status.label') ?? 'published';
            $request->merge(['status' => $statusVal]);
        }

        $brand->update(array_filter($request->only(['name', 'description', 'website', 'logo', 'status', 'order', 'is_featured']), fn ($v) => $v !== null));
        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($brand, $request->input('slug'));
        }

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_brand_success'), 'data' => $brand]);
    }

    public function deleteBrand($id): JsonResponse
    {
        if (! class_exists(Brand::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $brand = Brand::find($id);
        if (! $brand) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.brand_not_found', ['id' => $id])], 404);
        }

        $brand->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_brand_success')]);
    }

    public function getReviews(Request $request): JsonResponse
    {
        if (! class_exists(Review::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $query = Review::query()->with(['product', 'user']);

        if ($productId = $request->input('product_id')) {
            $query->where('product_id', $productId);
        }

        if ($star = $request->input('star')) {
            $query->where('star', $star);
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $reviews = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $reviews]);
    }

    public function getReview($id): JsonResponse
    {
        if (! class_exists(Review::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $review = Review::where('id', $id)->with(['product', 'user'])->first();
        if (! $review) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.review_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $review]);
    }

    public function createReview(Request $request): JsonResponse
    {
        if (! class_exists(Review::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'product_id' => ['required', 'integer'],
            'customer_id' => ['nullable', 'integer'],
            'star' => ['required', 'integer', 'between:1,5'],
            'comment' => ['required', 'string'],
            'status' => ['nullable', 'string'],
        ]);

        $review = Review::create([
            'product_id' => $validated['product_id'],
            'customer_id' => $validated['customer_id'] ?? 0,
            'star' => $validated['star'],
            'comment' => $validated['comment'],
            'status' => $validated['status'] ?? 'published',
        ]);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_review_success'), 'data' => $review], 201);
    }

    public function updateReview($id, Request $request): JsonResponse
    {
        if (! class_exists(Review::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $review = Review::find($id);
        if (! $review) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.review_not_found', ['id' => $id])], 404);
        }

        $review->update(array_filter($request->only(['status', 'comment', 'star']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_review_success'), 'data' => $review]);
    }

    public function deleteReview($id): JsonResponse
    {
        if (! class_exists(Review::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $review = Review::find($id);
        if (! $review) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.review_not_found', ['id' => $id])], 404);
        }

        $review->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_review_success')]);
    }

    public function getFlashSales(): JsonResponse
    {
        if (! class_exists(FlashSale::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $flashSales = FlashSale::query()
            ->with(['products'])
            ->orderByDesc('id')
            ->get();

        return response()->json(['status' => 'success', 'data' => $flashSales]);
    }

    public function getFlashSale($id): JsonResponse
    {
        if (! class_exists(FlashSale::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $flashSale = FlashSale::where('id', $id)->with(['products'])->first();
        if (! $flashSale) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.flash_sale_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $flashSale]);
    }

    public function createFlashSale(Request $request): JsonResponse
    {
        if (! class_exists(FlashSale::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'end_date' => ['required', 'date'],
            'status' => ['nullable', 'string'],
        ]);

        $flashSale = FlashSale::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_flash_sale_success'), 'data' => $flashSale], 201);
    }

    public function updateFlashSale($id, Request $request): JsonResponse
    {
        if (! class_exists(FlashSale::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $flashSale = FlashSale::find($id);
        if (! $flashSale) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.flash_sale_not_found', ['id' => $id])], 404);
        }

        $flashSale->update(array_filter($request->only(['name', 'end_date', 'status']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_flash_sale_success'), 'data' => $flashSale]);
    }

    public function deleteFlashSale($id): JsonResponse
    {
        if (! class_exists(FlashSale::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $flashSale = FlashSale::find($id);
        if (! $flashSale) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.flash_sale_not_found', ['id' => $id])], 404);
        }

        $flashSale->products()->detach();
        $flashSale->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_flash_sale_success')]);
    }

    public function getDiscounts(): JsonResponse
    {
        if (! class_exists(Discount::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $discounts = Discount::query()->orderByDesc('id')->get();

        return response()->json(['status' => 'success', 'data' => $discounts]);
    }

    public function getDiscount($id): JsonResponse
    {
        if (! class_exists(Discount::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $discount = Discount::where('id', $id)->orWhere('code', $id)->first();
        if (! $discount) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.discount_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $discount]);
    }

    public function createDiscount(Request $request): JsonResponse
    {
        if (! class_exists(Discount::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'code' => ['required', 'string', 'max:50', 'unique:ec_discounts,code'],
            'value' => ['required', 'numeric'],
            'type' => ['nullable', 'string'],
            'type_option' => ['nullable', 'string'],
            'quantity' => ['nullable', 'integer'],
            'start_date' => ['nullable', 'date'],
            'end_date' => ['nullable', 'date'],
        ]);

        $discount = Discount::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_discount_success'), 'data' => $discount], 201);
    }

    public function updateDiscount($id, Request $request): JsonResponse
    {
        if (! class_exists(Discount::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $discount = Discount::find($id);
        if (! $discount) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.discount_not_found', ['id' => $id])], 404);
        }

        $discount->update(array_filter($request->only(['title', 'value', 'type', 'type_option', 'quantity', 'start_date', 'end_date']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_discount_success'), 'data' => $discount]);
    }

    public function deleteDiscount($id): JsonResponse
    {
        if (! class_exists(Discount::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $discount = Discount::find($id);
        if (! $discount) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.discount_not_found', ['id' => $id])], 404);
        }

        $discount->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_discount_success')]);
    }

    public function getShippingMethods(): JsonResponse
    {
        if (! class_exists(ShippingRule::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $rules = ShippingRule::query()->with(['items'])->get();
        return response()->json(['status' => 'success', 'total' => $rules->count(), 'data' => $rules]);
    }

    public function createShippingMethod(Request $request): JsonResponse
    {
        if (! class_exists(ShippingRule::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'price' => ['required', 'numeric'],
            'type' => ['nullable', 'string'],
            'from' => ['nullable', 'numeric'],
            'to' => ['nullable', 'numeric'],
        ]);

        $rule = ShippingRule::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.shipping_rule_created_success'), 'data' => $rule], 201);
    }

    public function updateShippingMethod($id, Request $request): JsonResponse
    {
        if (! class_exists(ShippingRule::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $rule = ShippingRule::find($id);
        if (! $rule) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.shipping_rule_not_found')], 404);
        }

        $rule->update(array_filter($request->only(['name', 'price', 'type', 'from', 'to']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.shipping_rule_updated_success'), 'data' => $rule]);
    }

    public function deleteShippingMethod($id): JsonResponse
    {
        if (! class_exists(ShippingRule::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $rule = ShippingRule::find($id);
        if (! $rule) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.shipping_rule_not_found')], 404);
        }

        $rule->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.shipping_rule_deleted_success')]);
    }

    public function getTaxes(): JsonResponse
    {
        if (! class_exists(Tax::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $taxes = Tax::query()->orderBy('priority')->get();
        return response()->json(['status' => 'success', 'total' => $taxes->count(), 'data' => $taxes]);
    }

    public function createTax(Request $request): JsonResponse
    {
        if (! class_exists(Tax::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'percentage' => ['required', 'numeric'],
            'priority' => ['nullable', 'integer'],
            'status' => ['nullable', 'string'],
        ]);

        $tax = Tax::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_tax_success'), 'data' => $tax], 201);
    }

    public function updateTax($id, Request $request): JsonResponse
    {
        if (! class_exists(Tax::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $tax = Tax::find($id);
        if (! $tax) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.tax_not_found', ['id' => $id])], 404);
        }

        $tax->update(array_filter($request->only(['title', 'percentage', 'priority', 'status']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_tax_success'), 'data' => $tax]);
    }

    public function deleteTax($id): JsonResponse
    {
        if (! class_exists(Tax::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $tax = Tax::find($id);
        if (! $tax) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.tax_not_found', ['id' => $id])], 404);
        }

        $tax->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_tax_success')]);
    }

    public function getCurrencies(): JsonResponse
    {
        if (! class_exists(Currency::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $currencies = Currency::query()->orderBy('order')->get();
        return response()->json(['status' => 'success', 'total' => $currencies->count(), 'data' => $currencies]);
    }

    public function createCurrency(Request $request): JsonResponse
    {
        if (! class_exists(Currency::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'symbol' => ['required', 'string', 'max:10'],
            'is_prefix_symbol' => ['nullable', 'boolean'],
            'decimals' => ['nullable', 'integer'],
            'order' => ['nullable', 'integer'],
            'is_default' => ['nullable', 'boolean'],
            'exchange_rate' => ['nullable', 'numeric'],
        ]);

        $currency = Currency::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.currency_created_success'), 'data' => $currency], 201);
    }

    public function updateCurrency($id, Request $request): JsonResponse
    {
        if (! class_exists(Currency::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $currency = Currency::find($id);
        if (! $currency) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.currency_not_found')], 404);
        }

        $currency->update(array_filter($request->only(['title', 'symbol', 'is_prefix_symbol', 'decimals', 'order', 'is_default', 'exchange_rate']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.currency_updated_success'), 'data' => $currency]);
    }

    public function deleteCurrency($id): JsonResponse
    {
        if (! class_exists(Currency::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $currency = Currency::find($id);
        if (! $currency) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.currency_not_found')], 404);
        }

        $currency->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.currency_deleted_success')]);
    }

    public function getEcommerceReports(): JsonResponse
    {
        if (! class_exists(Product::class) || ! class_exists(Order::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ecommerce_not_activated')], 404);
        }

        $totalProducts = Product::query()->count();
        $inStockProducts = Product::query()->where('quantity', '>', 0)->count();
        $outOfStockProducts = Product::query()->where('quantity', '<=', 0)->count();

        $totalOrders = Order::query()->count();
        $completedOrders = Order::query()->where('status', 'completed')->count();
        $pendingOrders = Order::query()->where('status', 'pending')->count();
        $canceledOrders = Order::query()->where('status', 'canceled')->count();
        $totalRevenue = (float) Order::query()->where('status', 'completed')->sum('amount');

        $totalCustomers = class_exists(Customer::class) ? Customer::query()->count() : 0;

        $recentOrders = Order::query()->orderByDesc('id')->limit(5)->get(['id', 'code', 'amount', 'status', 'created_at']);
        $featuredProducts = Product::query()->where('is_featured', 1)->limit(5)->get(['id', 'name', 'price', 'quantity']);

        return response()->json([
            'status' => 'success',
            'data' => [
                'overview' => [
                    'total_revenue' => $totalRevenue,
                    'total_orders' => $totalOrders,
                    'completed_orders' => $completedOrders,
                    'pending_orders' => $pendingOrders,
                    'canceled_orders' => $canceledOrders,
                    'total_products' => $totalProducts,
                    'in_stock_products' => $inStockProducts,
                    'out_of_stock_products' => $outOfStockProducts,
                    'total_customers' => $totalCustomers,
                ],
                'recent_orders' => $recentOrders,
                'featured_products' => $featuredProducts,
            ],
        ]);
    }

    // ── 8. Blog & Content API (Posts, Post Categories, Tags) ──
    public function getPosts(Request $request): JsonResponse
    {
        if (! class_exists(Post::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $query = Post::query()->with(['categories', 'tags', 'author']);
        if (! $request->attributes->get('mer_api_catalog_manager')) {
            $query->where('status', 'published');
        }

        if ($search = $request->input('search')) {
            $query->where('name', 'like', "%{$search}%");
        }

        if ($categoryId = $request->input('category_id')) {
            $query->whereHas('categories', fn ($q) => $q->where('id', $categoryId));
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $posts = $query->orderByDesc('id')->paginate($perPage);

        $posts->getCollection()->transform(function ($post) {
            $post->uuid = $post->uuid ?? null;
            $post->reference_id = $post->uuid ?: (string) $post->id;
            $post->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($post);
            $post->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($post);
            return $post;
        });

        return response()->json(['status' => 'success', 'data' => $posts]);
    }

    public function getPost($id, Request $request): JsonResponse
    {
        if (! class_exists(Post::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }
        $query = Post::query()->with(['categories', 'tags', 'author', 'slugable']);
        if (! $request->attributes->get('mer_api_catalog_manager')) {
            $query->where('status', 'published');
        }
        if (is_numeric($id)) {
            $query->where('id', (int) $id);
        } elseif (Str::isUuid($id)) {
            $query->where('uuid', (string) $id);
        } else {
            $query->whereHas('slugable', fn ($slug) => $slug->where('key', $id));
        }
        $post = $query->first();

        if (! $post) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.post_not_found', ['id' => $id])], 404);
        }

        $post->uuid = $post->uuid ?? null;
        $post->reference_id = $post->uuid ?: (string) $post->id;
        $post->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($post);
        $post->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($post);

        return response()->json(['status' => 'success', 'data' => $post]);
    }

    public function createPost(Request $request): JsonResponse
    {
        if (! class_exists(Post::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'content' => ['nullable', 'string'],
            'description' => ['nullable', 'string'],
            'image' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
        ]);

        $post = Post::create($validated);

        if ($request->has('categories')) {
            $post->categories()->sync((array) $request->input('categories'));
        }

        if (class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($post, $request->input('slug') ?: $post->name);
        }

        // Lưu thông tin Meta Box SEO (Task 3.2 & 3.3)
        $seoInput = $request->only(['seo_title', 'seo_description', 'canonical_url', 'robots', 'seo_image', 'seo_meta']);
        if (! empty($seoInput['seo_meta']) && is_array($seoInput['seo_meta'])) {
            $seoInput = array_merge($seoInput, $seoInput['seo_meta']);
        }
        \Botble\Mer\Services\MerSeoService::saveSeoMetadata($post, $seoInput);

        $fresh = $post->fresh(['categories', 'tags', 'author']);
        $fresh->uuid = $fresh->uuid ?? null;
        $fresh->reference_id = $fresh->uuid ?: (string) $fresh->id;
        $fresh->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($fresh);
        $fresh->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($fresh);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.create_post_success'), 'data' => $fresh], 201);
    }

    public function updatePost($id, Request $request): JsonResponse
    {
        if (! class_exists(Post::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $post = is_numeric($id) ? Post::find($id) : (Str::isUuid($id) ? Post::where('uuid', $id)->first() : Post::where('slug', $id)->first());
        if (! $post) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.post_not_found', ['id' => $id])], 404);
        }

        $post->update($request->only(['name', 'content', 'description', 'image', 'status']));

        if ($request->has('categories')) {
            $post->categories()->sync((array) $request->input('categories'));
        }

        if ($request->filled('slug') && class_exists(SlugHelper::class)) {
            SlugHelper::createSlug($post, $request->input('slug'));
        }

        // Lưu thông tin Meta Box SEO (Task 3.2 & 3.3)
        $seoInput = $request->only(['seo_title', 'seo_description', 'canonical_url', 'robots', 'seo_image', 'seo_meta']);
        if (! empty($seoInput)) {
            if (! empty($seoInput['seo_meta']) && is_array($seoInput['seo_meta'])) {
                $seoInput = array_merge($seoInput, $seoInput['seo_meta']);
            }
            \Botble\Mer\Services\MerSeoService::saveSeoMetadata($post, $seoInput);
        }

        $fresh = $post->fresh(['categories', 'tags', 'author']);
        $fresh->uuid = $fresh->uuid ?? null;
        $fresh->reference_id = $fresh->uuid ?: (string) $fresh->id;
        $fresh->slug = \Botble\Mer\Services\MerSeoService::resolveSlug($fresh);
        $fresh->seo = \Botble\Mer\Services\MerSeoService::getSeoMetadata($fresh);

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.update_news_post_success'), 'data' => $fresh]);
    }

    public function deletePost($id): JsonResponse
    {
        if (! class_exists(Post::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $post = Post::find($id);
        if (! $post) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.post_not_found', ['id' => $id])], 404);
        }

        $post->delete();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_post_success')]);
    }

    public function getPostCategories(): JsonResponse
    {
        if (! class_exists(Category::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $categories = Category::query()->withCount('posts')->get();

        return response()->json(['status' => 'success', 'data' => $categories]);
    }

    public function createPostCategory(Request $request): JsonResponse
    {
        if (! class_exists(Category::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string'],
            'status' => ['nullable', 'string'],
        ]);

        $category = Category::create($validated);
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.post_category_created_success'), 'data' => $category], 201);
    }

    public function updatePostCategory($id, Request $request): JsonResponse
    {
        if (! class_exists(Category::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $category = Category::find($id);
        if (! $category) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.category_not_found')], 404);
        }

        $category->update(array_filter($request->only(['name', 'description', 'status', 'parent_id']), fn ($v) => $v !== null));
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.post_category_updated_success'), 'data' => $category]);
    }

    public function deletePostCategory($id): JsonResponse
    {
        if (! class_exists(Category::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $category = Category::find($id);
        if (! $category) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.category_not_found')], 404);
        }

        $category->delete();
        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.post_category_deleted_success')]);
    }

    public function getTags(): JsonResponse
    {
        if (! class_exists(Tag::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_blog_not_activated')], 404);
        }

        $tags = Tag::query()->withCount('posts')->get();

        return response()->json(['status' => 'success', 'data' => $tags]);
    }

    // ── 9. Customer Interaction API (Contact, FAQ, Newsletter) ──
    public function getContacts(Request $request): JsonResponse
    {
        if (! class_exists(Contact::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_contact_not_activated')], 404);
        }

        $query = Contact::query();
        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        $perPage = self::getApiPaginationLimit($request, 20);
        $contacts = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $contacts]);
    }

    public function getContact($id): JsonResponse
    {
        if (! class_exists(Contact::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_contact_not_activated')], 404);
        }

        $contact = Contact::find($id);
        if (! $contact) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.contact_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $contact]);
    }

    public function deleteContact($id): JsonResponse
    {
        if (! class_exists(Contact::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_contact_not_activated')], 404);
        }

        $contact = Contact::find($id);
        if (! $contact) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.contact_not_found', ['id' => $id])], 404);
        }

        $contact->delete();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_contact_success')]);
    }

    public function getFaqs(): JsonResponse
    {
        if (! class_exists(Faq::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_faq_not_activated')], 404);
        }

        $faqs = Faq::query()->with(['category'])->orderBy('category_id')->get();

        return response()->json(['status' => 'success', 'total' => $faqs->count(), 'data' => $faqs]);
    }

    public function getNewsletters(Request $request): JsonResponse
    {
        if (! class_exists(Newsletter::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_newsletter_not_activated')], 404);
        }

        $perPage = self::getApiPaginationLimit($request, 25);
        $newsletters = Newsletter::query()->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $newsletters]);
    }

    public function deleteNewsletter($id): JsonResponse
    {
        if (! class_exists(Newsletter::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_newsletter_not_activated')], 404);
        }

        $newsletter = Newsletter::find($id);
        if (! $newsletter) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.newsletter_email_not_found', ['id' => $id])], 404);
        }

        $newsletter->delete();

        return response()->json(['status' => 'success', 'message' => trans('plugins/mer::mer.delete_newsletter_email_success')]);
    }

    // ── 10. Media, Sliders & Ads API ──
    public function getSliders(): JsonResponse
    {
        if (! class_exists(SimpleSlider::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_slider_not_activated')], 404);
        }

        $sliders = SimpleSlider::query()->with(['sliderItems'])->get();

        return response()->json(['status' => 'success', 'data' => $sliders]);
    }

    public function getSlider($id): JsonResponse
    {
        if (! class_exists(SimpleSlider::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_slider_not_activated')], 404);
        }

        $slider = SimpleSlider::query()
            ->where('id', $id)
            ->orWhere('key', $id)
            ->with(['sliderItems'])
            ->first();

        if (! $slider) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.slider_not_found', ['id' => $id])], 404);
        }

        return response()->json(['status' => 'success', 'data' => $slider]);
    }

    public function getAds(): JsonResponse
    {
        if (! class_exists(Ads::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_ads_not_activated')], 404);
        }

        $ads = Ads::query()->get();

        return response()->json(['status' => 'success', 'data' => $ads]);
    }

    // ── 11. Geographic & Location API ──
    public function getStates(Request $request): JsonResponse
    {
        if (! class_exists(State::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_location_not_activated')], 404);
        }

        $states = State::query()->orderBy('name')->get(['id', 'name', 'country_id']);

        return response()->json(['status' => 'success', 'total' => $states->count(), 'data' => $states]);
    }

    public function getCities(Request $request): JsonResponse
    {
        if (! class_exists(City::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_location_not_activated')], 404);
        }

        $query = City::query();
        if ($stateId = $request->input('state_id')) {
            $query->where('state_id', $stateId);
        }

        $cities = $query->orderBy('name')->get(['id', 'name', 'state_id']);

        return response()->json(['status' => 'success', 'total' => $cities->count(), 'data' => $cities]);
    }

    // ── 12. System Audit & Backup API ──
    public function getAuditLogs(Request $request): JsonResponse
    {
        if (! class_exists(AuditHistory::class)) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.plugin_auditlog_not_activated')], 404);
        }

        $perPage = self::getApiPaginationLimit($request, 25);
        $logs = AuditHistory::query()->with('user')->orderByDesc('id')->paginate($perPage);

        return response()->json(['status' => 'success', 'data' => $logs]);
    }

    public function getBackups(): JsonResponse
    {
        $backupPath = storage_path('app/backup');
        $backups = [];

        if (File::isDirectory($backupPath)) {
            $dirs = File::directories($backupPath);
            foreach ($dirs as $dir) {
                $backups[] = [
                    'name' => basename($dir),
                    'path' => $dir,
                    'created_at' => date('Y-m-d H:i:s', File::lastModified($dir)),
                ];
            }
        }

        return response()->json(['status' => 'success', 'data' => $backups]);
    }

    public function createBackup(): JsonResponse
    {
        @set_time_limit(0);
        Artisan::call('cms:backup:create');

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.system_backup_triggered'),
            'output' => Artisan::output(),
        ]);
    }

    // ── 7. OpenAPI 3.0.0 Specification Generator ──
    public static function buildOpenApiSpec(): array
    {
        return \Botble\Mer\Services\OpenApiGeneratorService::generate();
    }

    public function openapi(Request $request)
    {
        $spec = static::buildOpenApiSpec();

        $isJson = $request->query('format') === 'json'
            || $request->wantsJson()
            || ($request->header('Accept') && str_contains($request->header('Accept'), 'application/json') && ! str_contains($request->header('Accept'), 'text/html'));

        if ($isJson) {
            return response()->json($spec, 200, [
                'Content-Type' => 'application/json',
                'Access-Control-Allow-Origin' => '*',
            ], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }

        $specUrl = url('/api/v2/openapi?format=json');

        return (new DocV2Controller())->index($request);
    }

    // ── 8. MER RESTful API Engine Management (Endpoints, Keys, Logs) ──

    public function getApiEndpoints(Request $request): JsonResponse
    {
        MerApiEndpoint::ensureTableAndDefaults();

        $query = MerApiEndpoint::query();
        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'LIKE', "%{$search}%")
                    ->orWhere('path', 'LIKE', "%{$search}%")
                    ->orWhere('description', 'LIKE', "%{$search}%");
            });
        }
        if ($group = $request->input('group')) {
            $query->where('group', $group);
        }
        if ($method = $request->input('method')) {
            $query->where('method', strtoupper($method));
        }
        if ($request->filled('status')) {
            $query->where('is_active', (bool) $request->input('status'));
        }

        $perPage = static::getApiPaginationLimit($request, 20, 200);
        $items = $query->orderBy('group')->orderBy('path')->paginate($perPage);

        return response()->json([
            'error' => false,
            'data' => $items,
        ]);
    }

    public function createApiEndpoint(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'path' => ['required', 'string', 'max:255'],
            'method' => ['required', 'string', 'max:10'],
            'group' => ['nullable', 'string', 'max:100'],
            'description' => ['nullable', 'string'],
            'rate_limit' => ['nullable', 'integer'],
        ]);

        $endpoint = MerApiEndpoint::query()->create([
            'name' => $validated['name'],
            'path' => $validated['path'],
            'method' => strtoupper($validated['method']),
            'group' => $validated['group'] ?? 'custom',
            'description' => $validated['description'] ?? null,
            'rate_limit' => (int) ($validated['rate_limit'] ?? 60),
            'is_active' => true,
        ]);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_endpoint_created_success'),
            'data' => $endpoint,
        ]);
    }

    public function updateApiEndpoint(Request $request, int|string $id): JsonResponse
    {
        $endpoint = MerApiEndpoint::query()->findOrFail((int) $id);
        $endpoint->update($request->only(['name', 'path', 'method', 'group', 'description', 'rate_limit', 'is_active']));

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_endpoint_updated_success'),
            'data' => $endpoint,
        ]);
    }

    public function deleteApiEndpoint(int|string $id): JsonResponse
    {
        $endpoint = MerApiEndpoint::query()->findOrFail((int) $id);
        $endpoint->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_endpoint_deleted_success'),
        ]);
    }

    public function toggleApiEndpoint(int|string $id): JsonResponse
    {
        $endpoint = MerApiEndpoint::query()->findOrFail((int) $id);
        $endpoint->is_active = ! $endpoint->is_active;
        $endpoint->save();

        return response()->json([
            'error' => false,
            'message' => $endpoint->is_active ? trans('plugins/mer::mer.api_endpoint_enabled') : trans('plugins/mer::mer.api_endpoint_disabled'),
            'data' => $endpoint,
        ]);
    }

    public function syncDefaultApiEndpoints(): JsonResponse
    {
        MerApiEndpoint::seedDefaultEndpoints();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_defaults_synced_success'),
            'total' => MerApiEndpoint::query()->count(),
        ]);
    }

    public function getApiKeys(Request $request): JsonResponse
    {
        $perPage = static::getApiPaginationLimit($request, 15, 100);
        $items = MerApiKey::query()->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'error' => false,
            'data' => $items,
        ]);
    }

    public function createApiKey(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'permissions' => ['nullable', 'array'],
        ]);

        $key = 'mer_pk_' . strtolower(Str::random(32));
        $secret = 'mer_sk_' . strtolower(Str::random(48));

        $apiKey = MerApiKey::query()->create([
            'name' => $validated['name'],
            'key' => $key,
            'secret' => $secret,
            'permissions' => $validated['permissions'] ?? ['*'],
            'status' => 'active',
        ]);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_key_created_success'),
            'data' => $apiKey,
        ]);
    }

    public function deleteApiKey(int|string $id): JsonResponse
    {
        $apiKey = MerApiKey::query()->findOrFail((int) $id);
        $apiKey->delete();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_key_deleted_success'),
        ]);
    }

    public function getApiLogs(Request $request): JsonResponse
    {
        $query = MerApiLog::query()->orderByDesc('id');

        if ($search = $request->input('search', $request->input('log_search'))) {
            $query->where(function ($q) use ($search) {
                $q->where('path', 'LIKE', "%{$search}%")
                    ->orWhere('ip_address', 'LIKE', "%{$search}%");
            });
        }
        if ($method = $request->input('method')) {
            $query->where('method', strtoupper($method));
        }
        if ($status = $request->input('status')) {
            if ($status === '2xx') {
                $query->whereBetween('status_code', [200, 299]);
            } elseif ($status === '4xx') {
                $query->whereBetween('status_code', [400, 499]);
            } elseif ($status === '5xx') {
                $query->whereBetween('status_code', [500, 599]);
            } else {
                $query->where('status_code', (int) $status);
            }
        }

        $perPage = static::getApiPaginationLimit($request, 20, 200);
        $items = $query->paginate($perPage);

        return response()->json([
            'error' => false,
            'data' => $items,
        ]);
    }

    public function clearApiLogs(): JsonResponse
    {
        MerApiLog::query()->truncate();

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.api_logs_cleared_success'),
        ]);
    }
}
