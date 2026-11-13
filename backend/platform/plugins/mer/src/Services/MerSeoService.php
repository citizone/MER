<?php

namespace Botble\Mer\Services;

use Botble\Base\Facades\MetaBox;
use Botble\Blog\Models\Post;
use Botble\Ecommerce\Models\Product;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class MerSeoService
{
    /**
     * Tối ưu hóa Tiêu đề SEO (khuyến nghị chuẩn 50 - 60 ký tự cho Google Ads & Search)
     */
    public static function optimizeTitle(string $rawTitle, ?string $siteName = 'Linh Kiện Anh Mập'): string
    {
        $clean = trim(strip_tags($rawTitle));
        if (empty($clean)) {
            return $siteName ?? '';
        }

        // Nếu chuỗi đã nằm trong khoảng lý tưởng 50-60 ký tự
        $len = mb_strlen($clean, 'UTF-8');
        if ($len >= 50 && $len <= 60) {
            return $clean;
        }

        // Nếu quá ngắn, bổ sung tên thương hiệu / hậu tố
        if ($len < 50 && $siteName) {
            $candidate = $clean . ' | ' . $siteName;
            $cLen = mb_strlen($candidate, 'UTF-8');
            if ($cLen <= 60) {
                return $candidate;
            }
            $shortCandidate = $clean . ' - ' . Str::limit($siteName, 60 - $len - 3, '');
            return trim($shortCandidate);
        }

        // Nếu quá dài (> 60 ký tự), cắt gọt tối ưu không đứt chữ
        if ($len > 60) {
            return Str::limit($clean, 57, '...');
        }

        return $clean;
    }

    /**
     * Tối ưu hóa Mô tả SEO (khuyến nghị chuẩn 150 - 160 ký tự)
     */
    public static function optimizeDescription(string $rawDesc, ?string $fallback = null): string
    {
        $clean = trim(preg_replace('/\s+/', ' ', strip_tags($rawDesc)));
        if (empty($clean)) {
            $clean = $fallback ? trim(preg_replace('/\s+/', ' ', strip_tags($fallback))) : '';
        }

        if (empty($clean)) {
            return 'Khám phá sản phẩm và bài viết công nghệ chính hãng chất lượng cao, giá tốt nhất với dịch vụ bảo hành chu đáo, giao nhanh toàn quốc.';
        }

        $len = mb_strlen($clean, 'UTF-8');
        if ($len >= 150 && $len <= 160) {
            return $clean;
        }

        if ($len > 160) {
            return Str::limit($clean, 157, '...');
        }

        // Nếu dưới 150 ký tự, thêm lời kêu gọi hành động chuẩn SEO
        if ($len < 130) {
            $cta = ' Cam kết chính hãng 100%, bảo hành uy tín, ưu đãi tốt nhất hôm nay!';
            if (mb_strlen($clean . $cta, 'UTF-8') <= 160) {
                return $clean . $cta;
            }
        }

        return $clean;
    }

    /**
     * Lấy toàn bộ Meta Box SEO chuẩn hóa cho Sản phẩm hoặc Bài viết
     */
    public static function getSeoMetadata(Model $model): array
    {
        $metaBox = [];
        if (class_exists(MetaBox::class)) {
            $metaBox = (array) MetaBox::getMetaData($model, 'seo_meta', true);
        }

        $siteName = setting('site_title', 'Linh Kiện Anh Mập');
        $rawTitle = Arr::get($metaBox, 'seo_title') ?: ($model->name ?? $model->title ?? '');
        $rawDesc = Arr::get($metaBox, 'seo_description') ?: ($model->description ?? $model->summary ?? $model->content ?? '');

        $seoTitle = self::optimizeTitle((string) $rawTitle, $siteName);
        $seoDesc = self::optimizeDescription((string) $rawDesc, $model->content ?? '');

        $slug = self::resolveSlug($model);
        $isProduct = $model instanceof Product;
        $baseUrl = rtrim(config('plugins.mer.general.' . ($isProduct ? 'storefront_url' : 'anhmap_url'), $isProduct ? 'https://mercms.shop' : 'https://linhkienanhmap.shop'), '/');
        $prefix = $isProduct ? '/products/' : '/pages/single/';
        $canonicalUrl = Arr::get($metaBox, 'canonical_url');
        if (empty($canonicalUrl)) {
            $canonicalUrl = $slug ? $baseUrl . $prefix . rawurlencode($slug) : $baseUrl;
        }

        // Robot thiết lập: index, follow hoặc noindex, nofollow
        $robotIndex = Arr::get($metaBox, 'index', 'index');
        $robots = ($robotIndex === 'noindex' || (isset($model->status) && (string) $model->status !== 'published'))
            ? 'noindex, nofollow'
            : 'index, follow';

        // Ảnh đại diện SEO
        $seoImage = Arr::get($metaBox, 'seo_image');
        if (empty($seoImage)) {
            $seoImage = $model->image ?? null;
            if (is_array($seoImage)) {
                $seoImage = reset($seoImage);
            }
        }
        if ($seoImage && ! Str::startsWith($seoImage, ['http://', 'https://'])) {
            $seoImage = url($seoImage);
        }

        $titleLen = mb_strlen($seoTitle, 'UTF-8');
        $descLen = mb_strlen($seoDesc, 'UTF-8');

        return [
            'seo_title' => $seoTitle,
            'seo_title_length' => $titleLen,
            'seo_title_status' => ($titleLen >= 50 && $titleLen <= 60) ? 'optimal' : ($titleLen < 50 ? 'short' : 'long'),
            'seo_description' => $seoDesc,
            'seo_description_length' => $descLen,
            'seo_description_status' => ($descLen >= 150 && $descLen <= 160) ? 'optimal' : ($descLen < 150 ? 'short' : 'long'),
            'canonical_url' => $canonicalUrl,
            'seo_keywords' => trim((string) Arr::get($metaBox, 'seo_keywords', '')) ?: self::generateKeywords($model, $siteName),
            'robots' => $robots,
            'seo_image' => $seoImage ?: url('logo.png'),
            'open_graph' => self::generateOpenGraph($model, $isProduct ? 'product' : 'article', $seoTitle, $seoDesc, $canonicalUrl, $seoImage),
            'schema' => $isProduct ? self::generateProductSchema($model, $canonicalUrl, $seoDesc, $seoImage) : self::generateArticleSchema($model, $canonicalUrl, $seoDesc, $seoImage),
        ];
    }

    /**
     * Sinh từ khóa SEO dự phòng (không truy vấn DB) để mọi bản ghi đều có meta keywords.
     */
    public static function generateKeywords(Model $model, ?string $siteName = null): string
    {
        $parts = array_filter([
            trim((string) ($model->name ?? $model->title ?? '')),
            trim((string) setting('mer_seo_default_keywords', '')),
            $siteName ?: (string) setting('site_title', 'Linh Kiện Anh Mập'),
        ]);

        $unique = [];
        foreach ($parts as $part) {
            foreach (preg_split('/\s*,\s*/u', $part, -1, PREG_SPLIT_NO_EMPTY) as $keyword) {
                $keyword = trim($keyword);
                if ($keyword !== '') {
                    $unique[mb_strtolower($keyword)] = $keyword;
                }
            }
        }

        return implode(', ', array_slice(array_values($unique), 0, 10));
    }

    /**
     * Lưu thông tin Meta Box SEO chuẩn hóa vào CSDL
     */
    public static function saveSeoMetadata(Model $model, array $input): void
    {
        if (! class_exists(MetaBox::class)) {
            return;
        }
        $meta = (array) MetaBox::getMetaData($model, 'seo_meta', true);
        foreach (['seo_title', 'seo_description', 'canonical_url', 'seo_image', 'seo_keywords'] as $key) {
            if (array_key_exists($key, $input)) {
                $meta[$key] = trim(strip_tags((string) $input[$key]));
            }
        }
        if (array_key_exists('robots', $input) || array_key_exists('index', $input)) {
            $meta['index'] = Arr::get($input, 'robots') === 'noindex, nofollow' || Arr::get($input, 'index') === 'noindex' ? 'noindex' : 'index';
        }
        MetaBox::saveMetaBoxData($model, 'seo_meta', $meta);
    }

    /**
     * Cấu trúc OpenGraph Tags phục vụ Facebook Ads / Zalo Ads
     */
    public static function generateOpenGraph(
        Model $model,
        string $type = 'product',
        ?string $title = null,
        ?string $desc = null,
        ?string $url = null,
        ?string $image = null
    ): array {
        $siteName = setting('site_title', 'Linh Kiện Anh Mập');
        $ogTitle = $title ?: ($model->name ?? $model->title ?? $siteName);
        $ogDesc = $desc ?: self::optimizeDescription($model->description ?? $model->content ?? '');
        $ogUrl = $url ?: url()->current();
        $ogImage = $image ?: ($model->image ?? url('logo.png'));

        if (is_array($ogImage)) {
            $ogImage = reset($ogImage);
        }
        if ($ogImage && ! Str::startsWith($ogImage, ['http://', 'https://'])) {
            $ogImage = url($ogImage);
        }

        $og = [
            'og:title' => $ogTitle,
            'og:description' => $ogDesc,
            'og:url' => $ogUrl,
            'og:type' => $type === 'product' ? 'product' : 'article',
            'og:site_name' => $siteName,
            'og:locale' => 'vi_VN',
            'og:image' => $ogImage,
            'og:image:alt' => $ogTitle,
            'twitter:card' => 'summary_large_image',
            'twitter:title' => $ogTitle,
            'twitter:description' => $ogDesc,
            'twitter:image' => $ogImage,
        ];

        // Dữ liệu mở rộng cho Sản phẩm (Facebook Catalog & Ads)
        if ($type === 'product') {
            $price = isset($model->sale_price) && $model->sale_price !== null && (float) $model->sale_price < (float) $model->price
                ? (float) $model->sale_price
                : (float) ($model->price ?? 0);

            $og['product:price:amount'] = (string) $price;
            $og['product:price:currency'] = 'VND';
            $og['product:availability'] = (! isset($model->quantity) || (int) $model->quantity > 0) ? 'in stock' : 'out of stock';
            $og['product:retailer_item_id'] = (string) ($model->uuid ?? $model->sku ?? $model->id);
            if (! empty($model->brand->name)) {
                $og['product:brand'] = $model->brand->name;
            }
        }

        return $og;
    }

    /**
     * Schema Product phục vụ Google Shopping Ads (Rich Snippets JSON-LD)
     */
    public static function generateProductSchema(
        Model $model,
        ?string $canonicalUrl = null,
        ?string $description = null,
        ?string $image = null
    ): array {
        $price = isset($model->sale_price) && $model->sale_price !== null && (float) $model->sale_price < (float) $model->price
            ? (float) $model->sale_price
            : (float) ($model->price ?? 0);

        $inStock = (! isset($model->with_storehouse_management) || ! $model->with_storehouse_management || (int) ($model->quantity ?? 1) > 0);
        $url = $canonicalUrl ?: url()->current();

        $images = [];
        if (! empty($image)) {
            $images[] = $image;
        }
        if (! empty($model->images) && is_array($model->images)) {
            foreach ($model->images as $img) {
                $imgUrl = Str::startsWith($img, ['http://', 'https://']) ? $img : url($img);
                if (! in_array($imgUrl, $images)) {
                    $images[] = $imgUrl;
                }
            }
        }
        if (empty($images)) {
            $images[] = url('logo.png');
        }

        $schema = [
            '@context' => 'https://schema.org/',
            '@type' => 'Product',
            'name' => $model->name ?? 'Sản phẩm',
            'image' => count($images) === 1 ? $images[0] : $images,
            'description' => $description ?: strip_tags($model->description ?? $model->name ?? ''),
            'sku' => $model->sku ?? ('SKU-' . $model->id),
            'productID' => (string) ($model->uuid ?? $model->id),
            'brand' => [
                '@type' => 'Brand',
                'name' => $model->brand->name ?? setting('site_title', 'Linh Kiện Anh Mập'),
            ],
            'offers' => [
                '@type' => 'Offer',
                'url' => $url,
                'priceCurrency' => 'VND',
                'price' => (string) $price,
                'priceValidUntil' => now()->addMonths(6)->toDateString(),
                'itemCondition' => 'https://schema.org/NewCondition',
                'availability' => $inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
                'seller' => [
                    '@type' => 'Organization',
                    'name' => setting('site_title', 'Linh Kiện Anh Mập'),
                ],
            ],
        ];

        return $schema;
    }

    /**
     * Schema NewsArticle / BlogPosting phục vụ Google Search Rich Snippets
     */
    public static function generateArticleSchema(
        Model $model,
        ?string $canonicalUrl = null,
        ?string $description = null,
        ?string $image = null
    ): array {
        $url = $canonicalUrl ?: url()->current();
        $siteName = setting('site_title', 'Linh Kiện Anh Mập');
        $siteLogo = url(setting('admin_logo', 'logo.png'));

        $authorName = $siteName;
        if (isset($model->author) && ! empty($model->author->name)) {
            $authorName = $model->author->name;
        }

        return [
            '@context' => 'https://schema.org/',
            '@type' => 'NewsArticle',
            'headline' => Str::limit($model->name ?? $model->title ?? '', 110, ''),
            'image' => [$image ?: url('logo.png')],
            'datePublished' => isset($model->created_at) ? $model->created_at->toIso8601String() : now()->toIso8601String(),
            'dateModified' => isset($model->updated_at) ? $model->updated_at->toIso8601String() : now()->toIso8601String(),
            'mainEntityOfPage' => [
                '@type' => 'WebPage',
                '@id' => $url,
            ],
            'author' => [
                '@type' => 'Person',
                'name' => $authorName,
            ],
            'publisher' => [
                '@type' => 'Organization',
                'name' => $siteName,
                'logo' => [
                    '@type' => 'ImageObject',
                    'url' => $siteLogo,
                ],
            ],
            'description' => $description ?: strip_tags($model->description ?? $model->summary ?? ''),
        ];
    }

    /**
     * Render toàn bộ HTML tags (<meta>, OpenGraph, Canonical, JSON-LD Schema) cho Web Header
     */
    public static function renderHtmlTags(Model $model): string
    {
        $seo = self::getSeoMetadata($model);

        $html = [];
        $html[] = '<!-- MER Standardized SEO & OpenGraph -->';
        $html[] = sprintf('<meta name="robots" content="%s">', e($seo['robots']));

        if ($seo['seo_keywords'] !== '') {
            $html[] = sprintf('<meta name="keywords" content="%s">', e($seo['seo_keywords']));
        }

        $html[] = sprintf('<link rel="canonical" href="%s">', e($seo['canonical_url']));

        foreach ($seo['open_graph'] as $property => $content) {
            if ($content !== null && $content !== '') {
                $attr = Str::startsWith($property, 'twitter:') ? 'name' : 'property';
                $html[] = sprintf('<meta %s="%s" content="%s">', $attr, e($property), e((string) $content));
            }
        }

        // JSON-LD Schema
        $html[] = '<!-- MER Google Rich Snippets Schema -->';
        $html[] = '<script type="application/ld+json">';
        $html[] = json_encode($seo['schema'], JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        $html[] = '</script>';

        return implode("\n", $html);
    }

    /**
     * Tra cứu Slug an toàn của Model
     */
    public static function resolveSlug(Model $model): string
    {
        if (! empty($model->slug)) {
            return (string) $model->slug;
        }

        if (isset($model->slugable) && ! empty($model->slugable->key)) {
            return (string) $model->slugable->key;
        }

        return Str::slug($model->name ?? $model->title ?? '');
    }

    /**
     * Lấy tổng hợp thống kê chuẩn hóa ID, UUID, Slug và SEO
     */
    public static function getSummaryStats(): array
    {
        $prodTotal = class_exists(Product::class) ? Product::count() : 0;
        $prodUuid = class_exists(Product::class) ? Product::whereNotNull('uuid')->where('uuid', '!=', '')->count() : 0;
        $prodSlug = class_exists(Product::class) ? Product::whereNotNull('slug')->where('slug', '!=', '')->count() : 0;

        $postTotal = class_exists(Post::class) ? Post::count() : 0;
        $postUuid = class_exists(Post::class) ? Post::whereNotNull('uuid')->where('uuid', '!=', '')->count() : 0;
        $postSlug = class_exists(Post::class) ? Post::whereNotNull('slug')->where('slug', '!=', '')->count() : 0;

        $orderTotal = class_exists(\Botble\Ecommerce\Models\Order::class) ? \Botble\Ecommerce\Models\Order::count() : 0;
        $orderUuid = class_exists(\Botble\Ecommerce\Models\Order::class) ? \Botble\Ecommerce\Models\Order::whereNotNull('uuid')->where('uuid', '!=', '')->count() : 0;

        return [
            'products' => [
                'total' => $prodTotal,
                'has_uuid' => $prodUuid,
                'has_slug' => $prodSlug,
            ],
            'posts' => [
                'total' => $postTotal,
                'has_uuid' => $postUuid,
                'has_slug' => $postSlug,
            ],
            'orders' => [
                'total' => $orderTotal,
                'has_uuid' => $orderUuid,
            ],
            'tracking' => MerTrackingService::getSettings(),
        ];
    }

    /**
     * Kiểm tra chuỗi có phải UUID v4 hợp lệ hay không
     */
    public static function isValidUuid(?string $val): bool
    {
        if (empty($val) || ! is_string($val)) {
            return false;
        }

        return Str::isUuid($val);
    }

    /**
     * Tạo UUID v4 mới đảm bảo duy nhất, tuyệt đối không trùng lặp trong bảng CSDL
     */
    public static function generateUniqueUuid(string $table, string $column = 'uuid'): string
    {
        do {
            $uuid = (string) Str::uuid();
        } while (DB::table($table)->where($column, $uuid)->exists());

        return $uuid;
    }

    /**
     * Quét và chuẩn hóa toàn bộ ID/UUID, Slug và Meta Box SEO cho Sản phẩm, Bài viết và Đơn hàng
     * Đảm bảo không tạo trùng và luôn luôn đúng chuẩn UUID v4
     */
    public static function standardizeAll(bool $force = false): array
    {
        $stats = [
            'orders_uuid' => 0,
            'products_uuid' => 0,
            'products_slug' => 0,
            'products_seo' => 0,
            'posts_uuid' => 0,
            'posts_slug' => 0,
            'posts_seo' => 0,
        ];

        // 1. Đơn hàng (ec_orders)
        if (class_exists(\Botble\Ecommerce\Models\Order::class)) {
            \Botble\Ecommerce\Models\Order::query()
                ->when(! $force, function ($q) {
                    $q->where(function ($q): void {
                        $q->whereNull('uuid')
                            ->orWhere('uuid', '')
                            ->orWhereRaw('LENGTH(uuid) != 36');
                    });
                })
                ->chunkById(200, function ($orders) use (&$stats, $force) {
                    foreach ($orders as $order) {
                        if ($force || ! self::isValidUuid($order->uuid)) {
                            $order->uuid = self::generateUniqueUuid('ec_orders', 'uuid');
                            $order->saveQuietly();
                            $stats['orders_uuid']++;
                        }
                    }
                });
        }

        // 2. Sản phẩm (ec_products)
        if (class_exists(Product::class)) {
            Product::query()->chunkById(200, function ($products) use (&$stats, $force) {
                foreach ($products as $prod) {
                    $dirty = false;
                    if ($force || ! self::isValidUuid($prod->uuid)) {
                        $prod->uuid = self::generateUniqueUuid('ec_products', 'uuid');
                        $dirty = true;
                        $stats['products_uuid']++;
                    }

                    $slug = $prod->slug ?: ($prod->slugable ? $prod->slugable->key : Str::slug($prod->name));
                    if (empty($prod->slug)) {
                        $prod->slug = $slug;
                        $dirty = true;
                    }

                    if ($dirty) {
                        $prod->saveQuietly();
                    }

                    // Đồng bộ bảng slugs (Đảm bảo không tạo trùng slug key)
                    if (class_exists(\Botble\Slug\Models\Slug::class)) {
                        $exists = \Botble\Slug\Models\Slug::query()
                            ->where('reference_type', Product::class)
                            ->where('reference_id', $prod->id)
                            ->exists();

                        if (! $exists) {
                            $key = $slug ?: 'product-' . $prod->id;
                            $count = 1;
                            while (\Botble\Slug\Models\Slug::query()->where('key', $key)->exists()) {
                                $key = $slug . '-' . ($count++);
                            }

                            \Botble\Slug\Models\Slug::query()->create([
                                'key' => $key,
                                'reference_type' => Product::class,
                                'reference_id' => $prod->id,
                                'prefix' => 'products',
                            ]);
                            $stats['products_slug']++;
                        }
                    }

                    // Tối ưu Meta Box SEO
                    $seo = self::getSeoMetadata($prod);
                    self::saveSeoMetadata($prod, [
                        'seo_title' => $seo['seo_title'],
                        'seo_description' => $seo['seo_description'],
                        'canonical_url' => $seo['canonical_url'],
                        'robots' => $seo['robots'],
                        'seo_image' => $seo['seo_image'],
                    ]);
                    $stats['products_seo']++;
                }
            });
        }

        // 3. Bài viết (posts)
        if (class_exists(Post::class)) {
            Post::query()->chunkById(200, function ($posts) use (&$stats, $force) {
                foreach ($posts as $post) {
                    $dirty = false;
                    if ($force || ! self::isValidUuid($post->uuid)) {
                        $post->uuid = self::generateUniqueUuid('posts', 'uuid');
                        $dirty = true;
                        $stats['posts_uuid']++;
                    }

                    if ($dirty) {
                        $post->saveQuietly();
                    }

                    $slug = $post->slug ?: ($post->slugable ? $post->slugable->key : Str::slug($post->name));

                    // Đồng bộ bảng slugs (Đảm bảo không tạo trùng slug key)
                    if (class_exists(\Botble\Slug\Models\Slug::class)) {
                        $exists = \Botble\Slug\Models\Slug::query()
                            ->where('reference_type', Post::class)
                            ->where('reference_id', $post->id)
                            ->exists();

                        if (! $exists) {
                            $key = $slug ?: 'post-' . $post->id;
                            $count = 1;
                            while (\Botble\Slug\Models\Slug::query()->where('key', $key)->exists()) {
                                $key = $slug . '-' . ($count++);
                            }

                            \Botble\Slug\Models\Slug::query()->create([
                                'key' => $key,
                                'reference_type' => Post::class,
                                'reference_id' => $post->id,
                                'prefix' => 'posts',
                            ]);
                            $stats['posts_slug']++;
                        }
                    }

                    $seo = self::getSeoMetadata($post);
                    self::saveSeoMetadata($post, [
                        'seo_title' => $seo['seo_title'],
                        'seo_description' => $seo['seo_description'],
                        'canonical_url' => $seo['canonical_url'],
                        'robots' => $seo['robots'],
                        'seo_image' => $seo['seo_image'],
                    ]);
                    $stats['posts_seo']++;
                }
            });
        }

        return $stats;
    }
}
