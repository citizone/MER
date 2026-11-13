<?php

namespace Botble\Mer\Console\Commands;

use Botble\Ecommerce\Enums\StockStatusEnum;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductCollection;
use Botble\Ecommerce\Models\ProductLabel;
use Botble\Ecommerce\Models\ProductTag;
use Botble\Ecommerce\Services\ProductCacheService;
use Botble\Media\Models\MediaFile;
use Botble\Media\Models\MediaFolder;
use Botble\Mer\Services\ProductTaxonomyService;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\DomCrawler\Crawler;

class ScrapeShopcomCommand extends Command
{
    protected $signature = 'mer:scrape-shopcom {--force : Bỏ qua kiểm tra bật/tắt trong cấu hình}';
    protected $description = 'Lấy trọn bộ Gallery sản phẩm từ Shopcom.vn và đồng bộ vào hệ thống Linh Kiện Anh Mập';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_scrape_shopcom');
        parent::__construct();
    }

    public function handle(): int
    {
        @ini_set('memory_limit', '-1');
        @set_time_limit(0);
        if (function_exists('gc_enable')) {
            gc_enable();
        }

        $this->info('🚀 Đang bắt đầu lấy sản phẩm và trọn bộ Gallery từ Shopcom.vn...');

        if (!$this->option('force') && !setting('mer_scrape_shopcom_enabled', 0)) {
            $this->warn('Tính năng lấy sản phẩm từ Shopcom đang tắt trong cài đặt. Dùng --force để chạy trực tiếp.');
            return self::SUCCESS;
        }

        $targetUrls = [
            'https://shopcom.vn/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/nguon-may-tinh/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/ram-bo-nho-trong/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/cpu-bo-vi-xu-ly/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/mainboard-bo-mach-chu/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/vga-card-man-hinh/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/o-cung-ssd/',
            'https://shopcom.vn/danh-muc-san-pham/linh-kien-may-tinh/case-vo-may-tinh/',
            'https://shopcom.vn/danh-muc-san-pham/man-hinh-may-tinh/',
            'https://shopcom.vn/danh-muc-san-pham/laptop/',
            'https://shopcom.vn/danh-muc-san-pham/may-tinh-de-ban/',
        ];

        // Khởi tạo Thương hiệu "Linh Kiện Anh Mập"
        $brand = Brand::firstOrCreate(
            ['name' => 'Linh Kiện Anh Mập'],
            [
                'description' => 'Thương hiệu phân phối Linh Kiện Anh Mập uy tín',
                'status' => 'published',
            ]
        );
        $this->info("✓ Thương hiệu: {$brand->name} (ID: {$brand->id})");

        // Tìm/Gán Cửa hàng "Linh Kiện Anh Mập" (Marketplace Store)
        $store = null;
        if (class_exists(\Botble\Marketplace\Models\Store::class)) {
            $store = \Botble\Marketplace\Models\Store::where('name', 'Linh Kiện Anh Mập')
                ->orWhere('name', 'LIKE', '%Linh Kiện Anh Mập%')
                ->first();
            if (!$store) {
                $store = \Botble\Marketplace\Models\Store::first();
            }
        }
        if ($store) {
            $this->info("✓ Cửa hàng Marketplace: {$store->name} (ID: {$store->id})");
        }

        // Khởi tạo Nhãn dán "Hot"
        $labelHot = ProductLabel::firstOrCreate(
            ['name' => 'Hot'],
            ['color' => '#ff0000', 'status' => 'published']
        );

        $defaultCollection = ProductCollection::where('name', 'Linh Kiện Bán Chạy')
            ->orWhere('slug', 'linh-kien-ban-chay')
            ->first();

        if (!$defaultCollection) {
            $defaultCollection = ProductCollection::create([
                'name' => 'Linh Kiện Bán Chạy',
                'slug' => 'linh-kien-ban-chay',
                'description' => 'Sản phẩm bán chạy tại Linh Kiện Anh Mập',
                'status' => 'published',
            ]);
        }

        // Thư mục "products" trong Media
        $mediaFolder = MediaFolder::firstOrCreate(
            ['slug' => 'products'],
            ['name' => 'products', 'user_id' => 0]
        );

        $allCategories = ProductCategory::get(['id', 'name']);
        $processedCount = 0;

        foreach ($targetUrls as $url) {
            $this->line("📡 Đang quét URL: {$url}");

            try {
                $response = Http::withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Referer'    => 'https://shopcom.vn/',
                ])->timeout(20)->get($url);

                if (!$response->successful()) {
                    $this->warn("   ⚠️ Không thể kết nối tới: {$url}");
                    continue;
                }

                $crawler = new Crawler($response->body());
                $productNodes = $crawler->filter('.product-small');

                if ($productNodes->count() === 0) {
                    continue;
                }

                $this->info("   📦 Tìm thấy {$productNodes->count()} sản phẩm trên trang.");

                $productNodes->each(function (Crawler $node) use ($brand, $store, $labelHot, $defaultCollection, $allCategories, $mediaFolder, &$processedCount) {
                    try {
                        // Tên sản phẩm
                        $titleNode = $node->filter('.product-title');
                        if ($titleNode->count() === 0) return;

                        $originalName = trim($titleNode->text());
                        if (empty($originalName)) return;

                        $newName = $originalName . ' tại Linh Kiện Anh Mập!';

                        // 1. Kiểm tra nếu sản phẩm đã được import trước đó thì BỎ QUA HOÀN TOÀN, không import lại
                        $existingProduct = Product::where('name', $newName)
                            ->orWhere('name', $originalName)
                            ->orWhere('name', 'LIKE', '%' . $originalName . '%')
                            ->first();

                        if ($existingProduct) {
                            $this->line("   ⏭️ Bỏ qua [{$originalName}]: Đã tồn tại trong hệ thống (ID: #{$existingProduct->id}).");
                            return;
                        }

                        // Link chi tiết sản phẩm để lấy trọn bộ gallery
                        $productUrl = null;
                        $linkNode = $titleNode->filter('a');
                        if ($linkNode->count() > 0) {
                            $productUrl = $linkNode->attr('href');
                        }

                        // Giá: Bóc tách chính xác tuyệt đối, tránh lỗi gộp số tiền dải giá thành số 32 chữ số
                        [$regularPrice, $salePrice] = $this->extractAccuratePriceFromNode($node);

                        // Lấy ảnh thumbnail của thẻ
                        $imgNode = $node->filter('img');
                        $cardImgUrl = null;
                        if ($imgNode->count() > 0) {
                            $cardImgUrl = $imgNode->attr('data-large_image') ?: ($imgNode->attr('data-src') ?: $imgNode->attr('src'));
                            if (Str::startsWith($cardImgUrl, 'data:')) {
                                $cardImgUrl = $imgNode->attr('data-src');
                            }
                        }

                        // Thu thập TOÀN BỘ Gallery ảnh
                        $galleryImageUrls = [];
                        if ($productUrl) {
                            $galleryImageUrls = $this->extractAllImagesFromProductPage($productUrl);
                        }
                        if (empty($galleryImageUrls) && $cardImgUrl) {
                            $galleryImageUrls = [$cardImgUrl];
                        }

                        $product = $existingProduct ?: new Product();

                        $product->name = $newName;
                        if ($regularPrice > 0) {
                            $product->price = $regularPrice;
                        }
                        if ($salePrice > 0) {
                            $product->sale_price = $salePrice;
                        } else {
                            $product->sale_price = 0;
                        }
                        $product->brand_id = $brand->id;
                        if ($store) {
                            $product->store_id = $store->id;
                        }
                        $product->status = 'published';

                        if (empty($product->sku) || !Str::startsWith($product->sku, 'LKAM-')) {
                            $product->sku = 'LKAM-' . strtoupper(Str::random(6)) . rand(100, 999);
                        }

                        if (!$existingProduct) {
                            $product->description = 'Sản phẩm ' . $newName . ' chính hãng chất lượng cao. Bảo hành uy tín tại Linh Kiện Anh Mập.';
                            $product->content = 'Thông số kỹ thuật và đánh giá chi tiết cho ' . $newName . '.';
                        }

                        // Tải, đổi tên chuẩn SEO và thêm TOÀN BỘ ảnh vào Media Library
                        if (!empty($galleryImageUrls)) {
                            $downloadedPaths = $this->downloadAndProcessMultipleImages($galleryImageUrls, $originalName, $mediaFolder->id);
                            if (!empty($downloadedPaths)) {
                                $product->image = $downloadedPaths[0];
                                $product->images = json_encode(array_values($downloadedPaths));
                            }
                        }

                        // Tồn kho: 1.000.000 + cho phép đặt hàng
                        if (setting('mer_scrape_auto_inventory', 1)) {
                            $product->with_storehouse_management = true;
                            $product->quantity = 1000000;
                            $product->allow_checkout_when_out_of_stock = true;
                            $product->stock_status = StockStatusEnum::IN_STOCK;
                        }

                        $product->save();

                        // Đảm bảo có Slug trong bảng slugs để hiển thị đúng URL và route
                        if (class_exists(\Botble\Slug\Facades\SlugHelper::class)) {
                            \Botble\Slug\Facades\SlugHelper::createSlug($product, $originalName);
                        }

                        // Định dạng lại SKU theo ID sản phẩm: LKAM-{ID}
                        if (Str::startsWith($product->sku, 'LKAM-')) {
                            $formattedSku = 'LKAM-' . str_pad($product->id, 6, '0', STR_PAD_LEFT);
                            if ($product->sku !== $formattedSku) {
                                $product->sku = $formattedSku;
                                $product->saveQuietly();
                            }
                        }

                        // Phân loại Danh mục Cha - Con
                        $matchedCategoryIds = $this->detectCategoryIds($originalName, $allCategories, $this->lastPageBreadcrumbs);
                        if (!empty($matchedCategoryIds)) {
                            $product->categories()->sync($matchedCategoryIds);

                            // Gán Bộ sưu tập
                            if (setting('mer_scrape_auto_collection', 1)) {
                                $collectionIds = [$defaultCollection->id];
                                foreach ($matchedCategoryIds as $cId) {
                                    $c = $allCategories->find($cId) ?: ProductCategory::find($cId);
                                    if ($c) {
                                        $colName = 'Bộ sưu tập ' . $c->name;
                                        $colSlug = Str::slug($colName);
                                        $col = ProductCollection::where('name', $colName)
                                            ->orWhere('name', html_entity_decode($colName, ENT_QUOTES, 'UTF-8'))
                                            ->orWhere('slug', $colSlug)
                                            ->orWhere('slug', 'LIKE', $colSlug . '-%')
                                            ->first();

                                        if (!$col) {
                                            $col = ProductCollection::create([
                                                'name' => $colName,
                                                'slug' => $colSlug,
                                                'status' => 'published',
                                            ]);
                                        }
                                        $collectionIds[] = $col->id;
                                    }
                                }
                                $product->productCollections()->sync(array_unique($collectionIds));
                            }
                        }

                        // Gán Thẻ (Tags)
                        if (setting('mer_scrape_auto_tags', 1)) {
                            $words = explode(' ', $originalName);
                            $tagIds = [];
                            foreach (array_slice($words, 0, 3) as $word) {
                                $word = trim($word);
                                if (mb_strlen($word) > 2) {
                                    $tag = ProductTag::firstOrCreate(
                                        ['name' => $word],
                                        ['status' => 'published']
                                    );
                                    $tagIds[] = $tag->id;
                                }
                            }
                            if (!empty($tagIds)) {
                                $product->tags()->sync($tagIds);
                            }
                        }

                        // Gán Nhãn dán Hot
                        if ($labelHot && setting('mer_scrape_auto_labels', 1)) {
                            $product->productLabels()->sync([$labelHot->id]);
                        }

                        // Tạo SEO Slug
                        if (!$existingProduct) {
                            Slug::create([
                                'reference_type' => Product::class,
                                'reference_id'   => $product->id,
                                'key'            => Str::slug($newName),
                                'prefix'         => SlugHelper::getPrefix(Product::class),
                            ]);
                        }

                        $processedCount++;
                        $this->line("   ✓ Đã lưu/cập nhật: {$newName} (Gallery: " . count($product->images ?? []) . " ảnh)");

                    } catch (\Throwable $e) {
                        $this->error("   ❌ Lỗi xử lý sản phẩm: " . $e->getMessage());
                    }
                });

            } catch (\Throwable $e) {
                $this->error("   ❌ Lỗi quét trang: " . $e->getMessage());
            }
        }

        // Xóa cache
        try {
            if (class_exists(ProductCacheService::class)) {
                app(ProductCacheService::class)->flush();
            }
        } catch (\Throwable $e) {}

        $this->info("✅ Đã hoàn tất cào dữ liệu! Tổng cộng đã xử lý: {$processedCount} lượt sản phẩm.");
        return self::SUCCESS;
    }

    /**
     * Bóc tách giá chuẩn xác từ thẻ sản phẩm, chống gộp dải giá thành số 32 chữ số
     */
    protected function extractAccuratePriceFromNode(Crawler $node): array
    {
        $regularPrice = 0;
        $salePrice = 0;

        try {
            $priceWrapper = $node->filter('.price-wrapper, .price');
            if ($priceWrapper->count() === 0) {
                return [0, 0];
            }

            $htmlSnippet = $priceWrapper->first()->html();

            // Xóa thẻ screen-reader-text gây lặp số tiền
            $cleanHtml = preg_replace('/<[^>]*class="[^"]*screen-reader-text[^"]*"[^>]*>.*?<\/[^>]+>/is', '', $htmlSnippet);

            // Tách riêng del (giá gốc) và ins (giá khuyến mại)
            $delHtml = '';
            $insHtml = '';
            if (preg_match('/<del[^>]*>(.*?)<\/del>/is', $cleanHtml, $dm)) {
                $delHtml = $dm[1];
            }
            if (preg_match('/<ins[^>]*>(.*?)<\/ins>/is', $cleanHtml, $im)) {
                $insHtml = $im[1];
            }

            if (!empty($delHtml) && !empty($insHtml)) {
                $delDigits = preg_replace('/[^0-9]/', '', strip_tags($delHtml));
                $insDigits = preg_replace('/[^0-9]/', '', strip_tags($insHtml));
                $regularPrice = (float) $delDigits;
                $salePrice = (float) $insDigits;
            } elseif (!empty($insHtml)) {
                $insDigits = preg_replace('/[^0-9]/', '', strip_tags($insHtml));
                $regularPrice = (float) $insDigits;
            } else {
                // Tìm tất cả các thẻ amount riêng biệt
                preg_match_all('/class="[^"]*amount[^"]*"[^>]*>(.*?)<\/(?:span|bdi|p)>/is', $cleanHtml, $amMatches);
                $amounts = [];
                if (!empty($amMatches[1])) {
                    foreach ($amMatches[1] as $amSnippet) {
                        $cleanText = strip_tags($amSnippet);
                        $digits = preg_replace('/[^0-9]/', '', $cleanText);
                        if (!empty($digits) && strlen($digits) >= 4 && strlen($digits) <= 11) {
                            $amounts[] = (float) $digits;
                        }
                    }
                }
                if (empty($amounts)) {
                    if (preg_match('/([0-9]{1,3}(?:\.[0-9]{3})+)/', $cleanHtml, $fallbackMatch)) {
                        $amounts[] = (float) str_replace('.', '', $fallbackMatch[1]);
                    }
                }

                if (!empty($amounts)) {
                    $regularPrice = min($amounts);
                }
            }

            // Chuẩn hóa: Sửa lỗi giá bị cắt thành 1 chữ số, thiếu 3 số 0, hoặc giá USD demo
            if ($regularPrice > 0) {
                $regularPrice = ProductTaxonomyService::normalizePrice($regularPrice);
            }
            if ($salePrice > 0) {
                $salePrice = ProductTaxonomyService::normalizePrice($salePrice);
            }

            // Đảm bảo giá gốc > giá khuyến mại
            if ($salePrice > 0 && $regularPrice > 0 && $salePrice >= $regularPrice) {
                $temp = $regularPrice;
                $regularPrice = $salePrice;
                $salePrice = $temp;
            }
        } catch (\Throwable $e) {
            // fallback
        }

        return [$regularPrice, $salePrice];
    }

    protected array $lastPageBreadcrumbs = [];

    /**
     * Bóc tách toàn bộ Gallery hình ảnh và Breadcrumbs từ trang chi tiết sản phẩm Shopcom
     */
    protected function extractAllImagesFromProductPage(string $url): array
    {
        $images = [];
        $this->lastPageBreadcrumbs = [];

        try {
            if (!Str::startsWith($url, ['http://', 'https://'])) {
                $url = 'https://shopcom.vn' . (!Str::startsWith($url, '/') ? '/' : '') . $url;
            }

            $response = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Referer'    => 'https://shopcom.vn/',
            ])->timeout(12)->get($url);

            if (!$response->successful()) {
                return [];
            }

            $crawler = new Crawler($response->body());

            // Trích xuất cây breadcrumbs theo thứ tự
            $crawler->filter('.woocommerce-breadcrumb a, .breadcrumbs a, .posted_in a')->each(function (Crawler $node) {
                $t = trim(strip_tags($node->text()));
                if (!empty($t) && !in_array(mb_strtolower($t), ['trang chủ', 'home', 'san-pham', 'sản phẩm'])) {
                    if (!in_array($t, $this->lastPageBreadcrumbs, true)) {
                        $this->lastPageBreadcrumbs[] = $t;
                    }
                }
            });

            // 1. Quét thẻ a[href] và img trong .woocommerce-product-gallery__image
            $slideNodes = $crawler->filter('.woocommerce-product-gallery__image');
            if ($slideNodes->count() > 0) {
                $slideNodes->each(function (Crawler $node) use (&$images) {
                    $aTag = $node->filter('a');
                    if ($aTag->count() > 0) {
                        $href = $aTag->attr('href');
                        if ($href && !Str::startsWith($href, 'data:')) {
                            $images[] = $href;
                        }
                    }

                    $imgTag = $node->filter('img');
                    if ($imgTag->count() > 0) {
                        $src = $imgTag->attr('data-large_image') ?: ($imgTag->attr('data-src') ?: $imgTag->attr('src'));
                        if ($src && !Str::startsWith($src, 'data:')) {
                            $images[] = $src;
                        }
                    }
                });
            }

            // 2. Quét thumbnail slider bên dưới
            $thumbNodes = $crawler->filter('.product-thumbnails .col a img, .thumbnails img');
            if ($thumbNodes->count() > 0) {
                $thumbNodes->each(function (Crawler $node) use (&$images) {
                    $src = $node->attr('data-large_image') ?: ($node->attr('data-src') ?: $node->attr('src'));
                    if ($src && !Str::startsWith($src, 'data:')) {
                        $images[] = $src;
                    }
                });
            }

            // 3. Nếu vẫn trống, lấy thẻ og:image và img.wp-post-image
            if (empty($images)) {
                $ogImage = $crawler->filter('meta[property="og:image"]');
                if ($ogImage->count() > 0) {
                    $content = $ogImage->attr('content');
                    if ($content) $images[] = $content;
                }

                $wpPostImg = $crawler->filter('img.wp-post-image, .product-images img');
                if ($wpPostImg->count() > 0) {
                    $src = $wpPostImg->attr('data-large_image') ?: ($wpPostImg->attr('data-src') ?: $wpPostImg->attr('src'));
                    if ($src) $images[] = $src;
                }
            }

        } catch (\Throwable $e) {}

        // Lọc và làm sạch
        $clean = [];
        foreach ($images as $img) {
            if (empty($img) || Str::startsWith($img, 'data:') || Str::contains($img, ['Artboard', 'logo', 'Frame-', 'maychu.svg', 'icon'])) {
                continue;
            }
            $clean[] = preg_replace('/-\d+x\d+(\.[a-zA-Z0-9]+)$/', '$1', $img);
        }

        return array_values(array_unique($clean));
    }

    /**
     * Tải TOÀN BỘ danh sách ảnh, ĐỔI TÊN CHUẨN SEO, THÊM VÀO MEDIA, TẠO ĐẦY ĐỦ THUMBNAILS (150x150, 300x300, 790x510)
     */
    protected function downloadAndProcessMultipleImages(array $urls, string $cleanProductName, int $folderId): array
    {
        $savedRelativePaths = [];
        $cleanSlug = Str::slug($cleanProductName);
        if (empty($cleanSlug)) {
            $cleanSlug = 'san-pham-' . time();
        }

        $index = 0;
        foreach ($urls as $url) {
            if (empty($url) || Str::startsWith($url, 'data:')) continue;

            try {
                if (!Str::startsWith($url, ['http://', 'https://'])) {
                    $url = 'https://shopcom.vn' . (!Str::startsWith($url, '/') ? '/' : '') . $url;
                }

                $response = Http::withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Referer'    => 'https://shopcom.vn/',
                ])->timeout(20)->get($url);

                if (!$response->successful()) {
                    continue;
                }

                $imageContents = $response->body();
                if (strlen($imageContents) < 500) {
                    continue;
                }

                $ext = strtolower(pathinfo(parse_url($url, PHP_URL_PATH), PATHINFO_EXTENSION) ?: 'jpg');
                if (!in_array($ext, ['jpg', 'jpeg', 'png', 'webp'])) {
                    $ext = 'jpg';
                }

                $baseName = ($index === 0) ? $cleanSlug : ($cleanSlug . '-' . ($index + 1));
                $fileName = $baseName . '.' . $ext;
                $relativePath = 'products/' . $fileName;

                // 1. Lưu file chính vào disk public và cả thư mục storage
                Storage::disk('public')->put($relativePath, $imageContents);

                $diskPath = storage_path('app/public/' . $relativePath);
                $publicPath = public_path('storage/' . $relativePath);
                @mkdir(dirname($diskPath), 0777, true);
                @mkdir(dirname($publicPath), 0777, true);
                @file_put_contents($diskPath, $imageContents);
                @file_put_contents($publicPath, $imageContents);

                // 2. TẠO ĐẦY ĐỦ CÁC THUMBNAIL CHO TẤT CẢ KÍCH THƯỚC:
                // 150x150 (thumb), 300x300 (small / slider slick), 790x510 (medium)
                $this->generateThumbnails($imageContents, $baseName, 'products/', $ext);

                // 3. Thêm vào Media Library Botble (media_files table)
                $displayName = $cleanProductName . ($index === 0 ? '' : ' - Ảnh ' . ($index + 1));
                $this->ensureMediaFileRecord($relativePath, $displayName, $folderId, $ext, strlen($imageContents));

                $savedRelativePaths[] = $relativePath;
                $index++;
                unset($imageContents);

            } catch (\Throwable $e) {}
        }

        return $savedRelativePaths;
    }

    /**
     * Tạo toàn bộ thumbnail (150x150, 300x300, 790x510) một cách tối ưu bộ nhớ
     */
    protected function generateThumbnails(string $imageContents, string $baseName, string $dirPrefix, string $ext): void
    {
        $sizes = [
            '150x150' => [150, 150],
            '300x300' => [300, 300],
            '790x510' => [790, 510],
        ];

        $srcImage = false;
        try {
            if (function_exists('imagecreatefromstring') && function_exists('imagecreatetruecolor')) {
                $srcImage = @imagecreatefromstring($imageContents);
            }
        } catch (\Throwable $e) {
            $srcImage = false;
        }

        if ($srcImage !== false) {
            $origW = imagesx($srcImage);
            $origH = imagesy($srcImage);

            foreach ($sizes as $sizeStr => $dims) {
                $tName = $baseName . '-' . $sizeStr . '.' . $ext;
                $tRelative = $dirPrefix . $tName;
                $tDiskPath = storage_path('app/public/' . $tRelative);
                $tPublicPath = public_path('storage/' . $tRelative);

                $width = $dims[0];
                $height = $dims[1];

                try {
                    $thumb = imagecreatetruecolor($width, $height);
                    if ($thumb !== false) {
                        if (in_array($ext, ['png', 'webp'])) {
                            imagealphablending($thumb, false);
                            imagesavealpha($thumb, true);
                            $transparent = imagecolorallocatealpha($thumb, 255, 255, 255, 127);
                            imagefilledrectangle($thumb, 0, 0, $width, $height, $transparent);
                        } else {
                            $white = imagecolorallocate($thumb, 255, 255, 255);
                            imagefilledrectangle($thumb, 0, 0, $width, $height, $white);
                        }

                        $ratio = min($width / $origW, $height / $origH);
                        $newW = (int) round($origW * $ratio);
                        $newH = (int) round($origH * $ratio);
                        $dstX = (int) round(($width - $newW) / 2);
                        $dstY = (int) round(($height - $newH) / 2);

                        imagecopyresampled($thumb, $srcImage, $dstX, $dstY, 0, 0, $newW, $newH, $origW, $origH);

                        if ($ext === 'png') {
                            imagepng($thumb, $tDiskPath, 8);
                        } elseif ($ext === 'webp' && function_exists('imagewebp')) {
                            imagewebp($thumb, $tDiskPath, 85);
                        } else {
                            imagejpeg($thumb, $tDiskPath, 85);
                        }

                        imagedestroy($thumb);
                        unset($thumb);

                        @copy($tDiskPath, $tPublicPath);
                        Storage::disk('public')->put($tRelative, @file_get_contents($tDiskPath) ?: $imageContents);
                        continue;
                    }
                } catch (\Throwable $e) {}

                // Fallback nếu tạo thumb lỗi
                @file_put_contents($tDiskPath, $imageContents);
                @file_put_contents($tPublicPath, $imageContents);
                Storage::disk('public')->put($tRelative, $imageContents);
            }

            imagedestroy($srcImage);
            unset($srcImage);
        } else {
            // Fallback nếu không nạp được GD: copy trực tiếp
            foreach ($sizes as $sizeStr => $dims) {
                $tName = $baseName . '-' . $sizeStr . '.' . $ext;
                $tRelative = $dirPrefix . $tName;
                $tDiskPath = storage_path('app/public/' . $tRelative);
                $tPublicPath = public_path('storage/' . $tRelative);

                @file_put_contents($tDiskPath, $imageContents);
                @file_put_contents($tPublicPath, $imageContents);
                Storage::disk('public')->put($tRelative, $imageContents);
            }
        }
    }

    /**
     * Đảm bảo bản ghi MediaFile tồn tại trong thư viện Media
     */
    protected function ensureMediaFileRecord(string $relativePath, string $name, int $folderId, string $ext = 'jpg', int $size = 0): void
    {
        try {
            $mediaFile = MediaFile::where('url', $relativePath)->first();
            if (!$mediaFile) {
                $mediaFile = new MediaFile();
            }

            $mediaFile->name = $name;
            $mediaFile->folder_id = $folderId;
            $mediaFile->mime_type = match(strtolower($ext)) {
                'png' => 'image/png',
                'webp' => 'image/webp',
                default => 'image/jpeg',
            };
            if ($size > 0) {
                $mediaFile->size = $size;
            }
            $mediaFile->url = $relativePath;
            $mediaFile->user_id = 0;
            $mediaFile->save();
        } catch (\Throwable $e) {}
    }

    /**
     * Tự động nhận diện và cập nhật Danh mục Cha - Con chuẩn xác
     */
    protected function detectCategoryIds(string $productName, $allCategories = null, array $breadcrumbNames = []): array
    {
        return \Botble\Mer\Services\CategoryHierarchyService::syncHierarchy($breadcrumbNames, $productName);
    }
}
