<?php

namespace Botble\Mer\Services\Frontend;

use Botble\Base\Enums\BaseStatusEnum;
use Botble\Menu\Models\Menu;
use Botble\Menu\Models\MenuNode;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Services\FrontendPageSettingService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Arr;
use Illuminate\Support\Str;

class HomeDataService
{
    protected array $defaultData = [
        'menuHeader' => [
            ['title' => 'Trang chủ', 'href' => '/'],
            ['title' => 'Sản phẩm', 'href' => '/products'],
            ['title' => 'Giới thiệu', 'href' => '/about'],
            ['title' => 'Tin tức', 'href' => '/blogs'],
            ['title' => 'Liên hệ', 'href' => '/contact'],
        ],
        'heroSection' => [
            'title' => 'MER BIO',
            'subtitle' => 'Hợp Chất Tự Nhiên - Chăm Sóc Sức Khỏe Chủ Động',
            'description' => 'Mua sắm ngay hôm nay và nhận ưu đãi đặc biệt',
            'backgroundImage' => '/images/hero/hero-banner.jpg',
            'button' => [
                'label' => 'Mua ngay',
                'url' => '/products',
            ],
        ],
        'expertsSection' => [
            'title' => 'Sứ mệnh và giá trị cốt lõi',
            'subtitle' => 'Đồng hành cùng cộng đồng, Alba Bio luôn theo đuổi ba giá trị cốt lõi',
            'description' => 'Giá trị đầu tiên mà chúng tôi đề cao là sự An toàn, các sản phẩm đều là các công trình khoa học được nghiên cứu kĩ lưỡng và có thử nghiệm trước khi đưa đến tay người tiêu dùng!',
        ],
        'forestSection' => [
            'title' => 'Vườn thảo dược',
            'description' => 'Discover breathtaking forests from around the world and learn about their unique ecosystems.',
            'button' => [
                'label' => 'Thăm vườn',
                'url' => '/explore',
            ],
        ],
        'moreExpertSection' => [
            'title' => 'Được nghiên cứu bởi chuyên gia',
            'description' => 'Mỗi sản phẩm đều được nghiên cứu - thử nghiệm bởi các Giáo sư, Tiến sĩ thuộc Viện Nghiên Cứu, Đào Tạo và Tư Vấn Khoa Học Công Nghệ.',
        ],
        'contactSection' => [
            'title' => 'Liên hệ với chúng tôi',
            'email' => 'support@example.com',
            'phone' => '0945673399',
            'address' => 'Lô số Đường: Số 19, Hương Hóa Thuận, Phường Ngọc Hồi, Quận Ba Đình, Thành phố Hà Nội, Việt Nam',
            'map' => [
                'latitude' => 10.772024,
                'longitude' => 106.698004,
            ],
        ],
        'menuFooter' => [
            'title' => 'CÔNG TY CỔ PHẦN ỨNG DỤNG KHOA HỌC VÀ CÔNG NGHỆ HÓA SINH ALBA BIO',
            'address' => 'Địa chỉ: Lô số Đường: Số 18, Hương Hóa Thuận, Phường Ngọc Hồi, Quận Ba Đình, Thành phố Hà Nội, Việt Nam',
            'phone' => '0945673399',
            'email' => 'support@example.com',
            'taxCode' => '0110269973',
            'businessHours' => 'Giấy chứng nhận đăng ký kinh doanh số: 0110269973',
            'placeRegister' => 'Phòng Đăng ký kinh doanh, sở Kế hoạch & Đầu tư thành phố Hà Nội',
        ],
    ];

    protected ?array $homePageConfig = null;

    public function getHomeData(bool $refresh = false): array
    {
        $ttl = max((int) $this->setting('mer_frontend_home_data_cache_ttl', 300), 30);
        $cacheVersion = (string) $this->setting('mer_frontend_home_data_cache_version', 'v1');
        $cacheKey = sprintf('mer:api:home-data:%s:%s', app()->getLocale(), $cacheVersion);

        if ($refresh) {
            Cache::forget($cacheKey);
        }

        return Cache::remember(
            $cacheKey,
            now()->addSeconds($ttl),
            fn (): array => $this->buildHomeData()
        );
    }

    public function filterSections(array $data, array $sections): array
    {
        if (! $sections) {
            return $data;
        }

        $filtered = [];

        foreach (['page', 'per_page', 'total', 'last_page'] as $key) {
            if (array_key_exists($key, $data)) {
                $filtered[$key] = $data[$key];
            }
        }

        foreach ($sections as $section) {
            if (array_key_exists($section, $data)) {
                $filtered[$section] = $data[$section];
            }
        }

        return $filtered;
    }

    protected function buildHomeData(): array
    {
        return $this->withTopLevelPagination([
            'menuHeader' => $this->resolveMenuHeader(),
            'heroSection' => $this->resolveHeroSection(),
            'expertsSection' => $this->resolveExpertsSection(),
            'featuredProductsSection' => $this->resolveFeaturedProductsSection(),
            'featuredPostsSection' => $this->resolveFeaturedPostsSection(),
            'moreExpertSection' => $this->resolveMoreExpertSection(),
            'contactSection' => $this->resolveContactSection(),
            'forestSection' => $this->resolveForestSection(),
            'menuFooter' => $this->resolveMenuFooter(),
        ]);
    }

    protected function resolveMenuHeader(): array
    {
        $menu = Menu::query()
            ->where('status', BaseStatusEnum::PUBLISHED)
            ->whereHas('locations', fn ($query) => $query->where('location', 'main-menu'))
            ->with([
                'menuNodes' => fn ($query) => $query
                    ->where('parent_id', 0)
                    ->orderBy('position')
                    ->orderBy('id'),
                'menuNodes.reference',
                'menuNodes.reference.slugable',
            ])
            ->first();

        if (! $menu || $menu->menuNodes->isEmpty()) {
            return $this->defaultData['menuHeader'];
        }

        $items = $menu->menuNodes
            ->map(function (MenuNode $node): array {
                return [
                    'title' => trim((string) $node->title),
                    'href' => $this->normalizeHref((string) $node->url),
                ];
            })
            ->filter(fn (array $item): bool => $item['title'] !== '')
            ->values()
            ->all();

        return $items ?: $this->defaultData['menuHeader'];
    }

    protected function resolveHeroSection(): array
    {
        $hero = $this->defaultData['heroSection'];

        $hero['title'] = $this->homeConfigString('hero_title', 'mer_frontend_home_hero_title', $hero['title']);
        $hero['subtitle'] = $this->homeConfigString('hero_subtitle', 'mer_frontend_home_hero_subtitle', $hero['subtitle']);
        $hero['description'] = $this->homeConfigString('hero_description', 'mer_frontend_home_hero_description', $hero['description']);
        $hero['backgroundImage'] = $this->normalizeAssetPath($this->homeConfigString('hero_background_image', 'mer_frontend_home_hero_background_image', $hero['backgroundImage']));
        $hero['button']['label'] = $this->homeConfigString('hero_button_label', 'mer_frontend_home_hero_button_label', $hero['button']['label']);
        $hero['button']['url'] = $this->normalizeHref($this->homeConfigString('hero_button_url', 'mer_frontend_home_hero_button_url', $hero['button']['url']));

        return $hero;
    }

    protected function resolveExpertsSection(): array
    {
        $experts = $this->defaultData['expertsSection'];

        $experts['title'] = $this->homeConfigString('experts_title', 'mer_frontend_home_experts_title', $experts['title']);
        $experts['subtitle'] = $this->homeConfigString('experts_subtitle', 'mer_frontend_home_experts_subtitle', $experts['subtitle']);
        $experts['description'] = $this->homeConfigString('experts_description', 'mer_frontend_home_experts_description', $experts['description']);

        return $experts;
    }

    protected function resolveFeaturedProductsSection(): array
    {
        $title = $this->homeConfigString('featured_product_section_title', 'mer_frontend_home_featured_product_section_title', 'Sản phẩm nổi bật');
        $count = $this->homeConfigInt('featured_product_count', 6);
        $position = $this->homeConfigString('featured_product_position', 'mer_frontend_home_featured_product_position', 'middle');
        $selectedIds = $this->homeConfigArray('featured_product_ids');
        $categoryId = $this->homeConfigNullableInt('featured_product_category_id');

        $query = MerProduct::query()->with('category');

        if ($categoryId) {
            $query->where('category_id', $categoryId);
        }

        if ($selectedIds !== []) {
            $products = MerProduct::query()
                ->with('category')
                ->whereIn('id', $selectedIds)
                ->get()
                ->keyBy('id');

            $items = collect($selectedIds)
                ->map(fn ($id) => $products->get((int) $id))
                ->filter()
                ->take($count)
                ->values();
        } else {
            $items = $query
                ->orderByDesc('is_featured')
                ->orderBy('order')
                ->orderByDesc('id')
                ->limit($count)
                ->get();
        }

        $transformedItems = $items
            ->map(function (MerProduct $product): array {
                return [
                    'id' => (int) $product->id,
                    'name' => (string) $product->name,
                    'slug' => (string) ($product->slug ?? ''),
                    'description' => (string) ($product->description ?? ''),
                    'image' => $this->normalizeAssetPath((string) ($product->image ?? '')),
                    'price' => (float) $product->price,
                    'sale_price' => $product->sale_price !== null ? (float) $product->sale_price : null,
                    'final_price' => (float) $product->final_price,
                    'category' => $product->category ? [
                        'id' => (int) $product->category->id,
                        'name' => (string) $product->category->name,
                        'slug' => (string) ($product->category->slug ?? ''),
                    ] : null,
                ];
            })
            ->values()
            ->all();

        return array_merge([
            'title' => $title,
            'count' => $count,
            'position' => $position,
            'items' => $transformedItems,
        ], $this->paginationMeta(count($transformedItems)));
    }

    protected function resolveFeaturedPostsSection(): array
    {
        $title = $this->homeConfigString('featured_post_section_title', 'mer_frontend_home_featured_post_section_title', 'Bài viết nổi bật');
        $count = $this->homeConfigInt('featured_post_count', 4);
        $position = $this->homeConfigString('featured_post_position', 'mer_frontend_home_featured_post_position', 'bottom');
        $group = $this->homeConfigString('featured_post_group', 'mer_frontend_home_featured_post_group', 'all');
        $selectedIds = $this->homeConfigArray('featured_post_ids');

        if ($selectedIds !== []) {
            $posts = MerBlogPost::query()
                ->with('categories:id,name,slug')
                ->whereIn('id', $selectedIds)
                ->get()
                ->keyBy('id');

            $items = collect($selectedIds)
                ->map(fn ($id) => $posts->get((int) $id))
                ->filter()
                ->filter(fn (MerBlogPost $post): bool => $this->matchesFeaturedPostGroup($post, $group))
                ->take($count)
                ->values();
        } else {
            $items = MerBlogPost::query()
                ->with('categories:id,name,slug')
                ->when($group !== '' && $group !== 'all', function ($query) use ($group): void {
                    $this->applyFeaturedPostGroupScope($query, $group);
                })
                ->orderByDesc('published_at')
                ->orderByDesc('id')
                ->limit($count)
                ->get();
        }

        $transformedItems = $items
            ->map(function (MerBlogPost $post): array {
                return [
                    'id' => (int) $post->id,
                    'title' => (string) $post->title,
                    'slug' => (string) ($post->slug ?? ''),
                    'excerpt' => (string) ($post->excerpt ?? ''),
                    'thumbnail' => $this->normalizeAssetPath((string) ($post->thumbnail ?? '')),
                    'publishedAt' => $post->published_at?->toIso8601String(),
                    'category' => $this->resolveBlogCategoryAlias($post),
                    'categories' => $post->categories
                        ->map(fn ($category): array => [
                            'id' => (int) $category->id,
                            'name' => (string) $category->name,
                            'slug' => (string) ($category->slug ?? ''),
                        ])
                        ->values()
                        ->all(),
                ];
            })
            ->values()
            ->all();

        return array_merge([
            'title' => $title,
            'count' => $count,
            'group' => $group,
            'position' => $position,
            'items' => $transformedItems,
        ], $this->paginationMeta(count($transformedItems)));
    }

    protected function resolveMoreExpertSection(): array
    {
        $moreExpert = $this->defaultData['moreExpertSection'];

        $moreExpert['title'] = $this->homeConfigString('more_expert_title', 'mer_frontend_home_more_expert_title', $moreExpert['title']);
        $moreExpert['description'] = $this->homeConfigString('more_expert_description', 'mer_frontend_home_more_expert_description', $moreExpert['description']);

        return $moreExpert;
    }

    protected function resolveContactSection(): array
    {
        $contact = $this->defaultData['contactSection'];
        $contact['email'] = $this->defaultContactEmail();

        $contact['title'] = $this->homeConfigString('contact_title', 'mer_frontend_home_contact_title', $contact['title']);

        $email = (string) $this->themeOption('email', '');
        $phone = (string) $this->themeOption('hotline', '');
        $address = (string) $this->themeOption('address', '');

        $contact['email'] = $email !== '' ? $email : $this->homeConfigString('contact_email', 'mer_frontend_home_contact_email', $contact['email']);
        $contact['phone'] = $phone !== '' ? $phone : $this->homeConfigString('contact_phone', 'mer_frontend_home_contact_phone', $contact['phone']);
        $contact['address'] = $address !== '' ? $address : $this->homeConfigString('contact_address', 'mer_frontend_home_contact_address', $contact['address']);

        $contact['map']['latitude'] = $this->homeConfigFloat('contact_map_latitude', 'mer_frontend_home_contact_map_latitude', (float) $contact['map']['latitude']);
        $contact['map']['longitude'] = $this->homeConfigFloat('contact_map_longitude', 'mer_frontend_home_contact_map_longitude', (float) $contact['map']['longitude']);

        return $contact;
    }

    protected function resolveForestSection(): array
    {
        $forest = $this->defaultData['forestSection'];

        $forest['title'] = $this->homeConfigString('forest_title', 'mer_frontend_home_forest_title', $forest['title']);
        $forest['description'] = $this->homeConfigString('forest_description', 'mer_frontend_home_forest_description', $forest['description']);
        $forest['button']['label'] = $this->homeConfigString('forest_button_label', 'mer_frontend_home_forest_button_label', $forest['button']['label']);
        $forest['button']['url'] = $this->normalizeHref($this->homeConfigString('forest_button_url', 'mer_frontend_home_forest_button_url', $forest['button']['url']));

        return $forest;
    }

    protected function resolveMenuFooter(): array
    {
        $footer = $this->defaultData['menuFooter'];
        $footer['email'] = $this->defaultContactEmail();
        $contact = $this->resolveContactSection();

        $title = $this->homeConfigString('footer_title', 'mer_frontend_home_footer_title', '');

        if ($title === '') {
            $title = (string) $this->setting('mer_company_name', '');
        }

        if ($title === '') {
            $title = (string) $this->setting('mer_company_name', '');
        }

        if ($title === '') {
            $title = $footer['title'];
        }

        $footer['title'] = $title;
        $footer['address'] = $this->homeConfigString('footer_address', 'mer_frontend_home_footer_address', $contact['address'] ?: $footer['address']);
        $footer['phone'] = $this->homeConfigString('footer_phone', 'mer_frontend_home_footer_phone', $contact['phone'] ?: $footer['phone']);
        $footer['email'] = $this->homeConfigString('footer_email', 'mer_frontend_home_footer_email', $contact['email'] ?: $footer['email']);
        $footer['taxCode'] = $this->homeConfigString('footer_tax_code', 'mer_frontend_home_footer_tax_code', $footer['taxCode']);
        $footer['businessHours'] = $this->homeConfigString('footer_business_hours', 'mer_frontend_home_footer_business_hours', $footer['businessHours']);
        $footer['placeRegister'] = $this->homeConfigString('footer_place_register', 'mer_frontend_home_footer_place_register', $footer['placeRegister']);

        return $footer;
    }

    protected function normalizeHref(string $href): string
    {
        $href = trim($href);

        if ($href === '') {
            return '#';
        }

        if (Str::startsWith($href, ['http://', 'https://', 'mailto:', 'tel:', '#'])) {
            return $href;
        }

        if (Str::startsWith($href, ['/','?'])) {
            return $href;
        }

        return '/' . ltrim($href, '/');
    }

    protected function normalizeAssetPath(string $path): string
    {
        $path = trim($path);

        if ($path === '') {
            return '';
        }

        if (Str::startsWith($path, ['http://', 'https://', '/'])) {
            return $path;
        }

        return '/' . ltrim($path, '/');
    }

    protected function floatSetting(string $key, float $default): float
    {
        $value = $this->setting($key, null);

        if ($value === null || $value === '') {
            return $default;
        }

        return (float) $value;
    }

    protected function themeOption(string $key, mixed $default = null): mixed
    {
        if (function_exists('theme_option')) {
            return theme_option($key, $default);
        }

        return $default;
    }

    protected function setting(string $key, mixed $default = null): mixed
    {
        return setting($key, $default);
    }

    protected function defaultContactEmail(): string
    {
        $email = trim((string) config('mail.from.address', ''));

        return filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : 'support@example.com';
    }

    protected function homePageConfig(): array
    {
        if ($this->homePageConfig !== null) {
            return $this->homePageConfig;
        }

        try {
            return $this->homePageConfig = app(FrontendPageSettingService::class)->getPageConfig('home');
        } catch (\Throwable) {
            return $this->homePageConfig = [];
        }
    }

    protected function homeConfigString(string $configKey, string $legacyKey, string $default = ''): string
    {
        $value = Arr::get($this->homePageConfig(), $configKey);

        if (is_string($value) && trim($value) !== '') {
            return trim($value);
        }

        $legacyValue = $this->setting($legacyKey, null);

        if (is_string($legacyValue) && trim($legacyValue) !== '') {
            return trim($legacyValue);
        }

        return $default;
    }

    protected function homeConfigFloat(string $configKey, string $legacyKey, float $default): float
    {
        $value = Arr::get($this->homePageConfig(), $configKey);

        if ($value !== null && $value !== '') {
            return (float) $value;
        }

        return $this->floatSetting($legacyKey, $default);
    }

    protected function homeConfigInt(string $configKey, int $default): int
    {
        $value = Arr::get($this->homePageConfig(), $configKey);

        if ($value === null || $value === '') {
            return $default;
        }

        return max(1, (int) $value);
    }

    protected function homeConfigNullableInt(string $configKey): ?int
    {
        $value = Arr::get($this->homePageConfig(), $configKey);

        if ($value === null || $value === '') {
            return null;
        }

        return (int) $value;
    }

    protected function homeConfigArray(string $configKey): array
    {
        return collect(Arr::wrap(Arr::get($this->homePageConfig(), $configKey, [])))
            ->filter(fn ($value): bool => $value !== null && $value !== '')
            ->map(fn ($value): int => (int) $value)
            ->unique()
            ->values()
            ->all();
    }

    protected function withTopLevelPagination(array $payload): array
    {
        return array_merge($this->paginationMeta(), $payload);
    }

    protected function paginationMeta(int $total = 1, ?int $perPage = null, int $page = 1): array
    {
        $perPage = $perPage ?? ($total > 0 ? max(1, $total) : 1);
        $lastPage = max(1, (int) ceil(($total > 0 ? $total : 1) / max(1, $perPage)));

        return [
            'page' => $page,
            'per_page' => $perPage,
            'total' => $total,
            'last_page' => $lastPage,
        ];
    }

    protected function applyFeaturedPostGroupScope($query, string $group): void
    {
        if (in_array($group, ['event', 'health'], true)) {
            [$min, $max] = $this->blogPublicIdRange($group);

            $query
                ->whereBetween('public_id', [$min, $max])
                ->whereHas('categories', fn ($categoryQuery) => $categoryQuery->where('slug', $this->resolveBlogCategorySlug($group)));

            return;
        }

        $query->whereHas('categories', fn ($categoryQuery) => $categoryQuery->where('slug', $group));
    }

    protected function matchesFeaturedPostGroup(MerBlogPost $post, string $group): bool
    {
        if ($group === '' || $group === 'all') {
            return true;
        }

        if (in_array($group, ['event', 'health'], true) && ! $this->isBlogPublicIdInRange((int) $post->public_id, $group)) {
            return false;
        }

        $expectedSlug = in_array($group, ['event', 'health'], true)
            ? $this->resolveBlogCategorySlug($group)
            : $group;

        return $post->categories->contains(fn ($category): bool => (string) ($category->slug ?? '') === $expectedSlug);
    }

    protected function resolveBlogCategoryAlias(MerBlogPost $post): string
    {
        if ($this->isBlogPublicIdInRange((int) $post->public_id, 'health')) {
            return 'health';
        }

        if ($this->isBlogPublicIdInRange((int) $post->public_id, 'event')) {
            return 'event';
        }

        $eventSlug = $this->resolveBlogCategorySlug('event');
        $healthSlug = $this->resolveBlogCategorySlug('health');

        foreach ($post->categories as $category) {
            $slug = (string) ($category->slug ?? '');

            if ($slug === $healthSlug) {
                return 'health';
            }

            if ($slug === $eventSlug) {
                return 'event';
            }
        }

        return 'event';
    }

    protected function resolveBlogCategorySlug(string $alias): string
    {
        $key = $alias === 'health'
            ? 'mer_frontend_blogs_health_category_slug'
            : 'mer_frontend_blogs_event_category_slug';

        $slug = Str::slug((string) $this->setting($key, $alias));

        return $slug !== '' ? $slug : $alias;
    }

    protected function blogPublicIdRange(string $alias): array
    {
        if ($alias === 'health') {
            return [301, 399];
        }

        return [201, 299];
    }

    protected function isBlogPublicIdInRange(int $publicId, string $alias): bool
    {
        [$min, $max] = $this->blogPublicIdRange($alias);

        return $publicId >= $min && $publicId <= $max;
    }
}
