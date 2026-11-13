<?php

namespace Botble\Mer\Console\Commands;

use Botble\Ecommerce\Enums\StockStatusEnum;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductCollection;
use Botble\Ecommerce\Models\ProductLabel;
use Botble\Ecommerce\Services\ProductCacheService;
use Botble\Media\Facades\RvMedia;
use Botble\Media\Models\MediaFile;
use Botble\Media\Models\MediaFolder;
use Botble\Mer\Services\ProductTaxonomyService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Symfony\Component\DomCrawler\Crawler;

class SyncExistingShopcomProductsCommand extends Command
{
    protected $signature = 'mer:sync-products {--force-image : Luôn tìm và tải lại toàn bộ ảnh từ Shopcom kể cả khi đã có ảnh} {--all : Xử lý toàn bộ sản phẩm trong hệ thống}';
    protected $description = 'Lấy trọn bộ Gallery ảnh từ Shopcom, đổi tên chuẩn SEO, tạo đầy đủ thumbnail (150x150, 300x300, 790x510), thêm vào Media và đồng bộ CSDL';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_sync_products');
        parent::__construct();
    }

    public function handle(): int
    {
        @ini_set('memory_limit', '-1');
        @set_time_limit(0);
        if (function_exists('gc_enable')) {
            gc_enable();
        }

        $this->info('🚀 Bắt đầu phát hiện sản phẩm Shopcom & đồng bộ TOÀN BỘ GALLERY hình ảnh vào Media...');

        // 1. Khởi tạo Brand "Linh Kiện Anh Mập"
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

        // 2. Khởi tạo Nhãn dán "Hot"
        $labelHot = ProductLabel::firstOrCreate(
            ['name' => 'Hot'],
            ['color' => '#ff0000', 'status' => 'published']
        );

        // 3. Khởi tạo Bộ sưu tập mặc định
        $defaultCollection = ProductCollection::where('name', 'Linh Kiện Bán Chạy')
            ->orWhere('slug', 'linh-kien-ban-chay')
            ->first();

        if (!$defaultCollection) {
            $defaultCollection = ProductCollection::create([
                'name' => 'Linh Kiện Bán Chạy',
                'slug' => 'linh-kien-ban-chay',
                'description' => 'Bộ sưu tập sản phẩm linh kiện tại Linh Kiện Anh Mập',
                'status' => 'published',
            ]);
        }

        // Đảm bảo thư mục "products" tồn tại trong Media Library
        $mediaFolder = MediaFolder::firstOrCreate(
            ['slug' => 'products'],
            ['name' => 'products', 'user_id' => 0]
        );

        // Lấy tất cả categories
        $allCategories = ProductCategory::get(['id', 'name']);
        $this->info("✓ Đã tải " . $allCategories->count() . " danh mục trong CSDL để khớp nối.");

        // 4. Lấy tất cả sản phẩm cần đồng bộ
        $products = Product::where('is_variation', 0)->get();
        $this->info("✓ Tìm thấy {$products->count()} sản phẩm cần kiểm tra.");

        // Đảm bảo tất cả sản phẩm hiện có đều có Slug trong bảng slugs để không bao giờ bị lỗi route
        if (class_exists(\Botble\Slug\Facades\SlugHelper::class)) {
            $productsWithoutSlug = Product::whereDoesntHave('slugable')->get();
            if ($productsWithoutSlug->count() > 0) {
                $this->info("⚙️ Đang tự động tạo Slug cho {$productsWithoutSlug->count()} sản phẩm thiếu slug...");
                foreach ($productsWithoutSlug as $p) {
                    $pClean = trim(preg_replace('/(\s*tại\s+Linh\s+Kiện\s+Anh\s+Mập!?)+$/iu', '', $p->name));
                    \Botble\Slug\Facades\SlugHelper::createSlug($p, $pClean ?: $p->name);
                }
            }
        }

        $detectedCount = 0;
        $updatedCount = 0;
        $imageFixedCount = 0;
        $categoryFixedCount = 0;

        foreach ($products as $product) {
            $name = $product->name;
            $cleanName = trim(preg_replace('/(\s*tại\s+Linh\s+Kiện\s+Anh\s+Mập!?)+$/iu', '', $name));
            $cleanName = trim(rtrim($cleanName, '!-'));

            // Phát hiện sản phẩm lấy từ Shopcom
            $isShopcomProduct = str_contains($name, 'Linh Kiện Anh Mập')
                || ($product->brand_id && $product->brand_id == $brand->id)
                || str_contains($product->description ?? '', 'Linh Kiện Anh Mập')
                || $this->option('all');

            if (!$isShopcomProduct) {
                continue;
            }

            // Kiểm tra trạng thái Hình ảnh hiện tại
            $currentImages = $product->images;
            if (is_string($currentImages)) {
                $currentImages = json_decode($currentImages, true) ?: [];
            }
            $currentImages = array_values(array_filter((array) $currentImages));
            $currentImg = $product->image ?: ($currentImages[0] ?? null);

            $hasValidLocalImage = false;
            if (!empty($currentImg)) {
                $mainPath = file_exists(storage_path('app/public/' . $currentImg)) || file_exists(public_path('storage/' . $currentImg));
                if ($mainPath) {
                    $hasValidLocalImage = true;
                }
            }

            // 0. Chuẩn hóa giá: Sửa lỗi giá bị cắt thành 1 chữ số (2đ, 3đ, 4đ...) hoặc thiếu 3 số 0
            $pPrice = (float) $product->price;
            $pSalePrice = (float) $product->sale_price;
            $newPrice = ProductTaxonomyService::normalizePrice($pPrice, $cleanName, ($product->content ?? '') . ' ' . ($product->description ?? ''));
            $newSalePrice = $pSalePrice > 0 ? ProductTaxonomyService::normalizePrice($pSalePrice, $cleanName) : 0;

            if ($newSalePrice > 0 && $newPrice > 0 && $newSalePrice >= $newPrice) {
                $tmp = $newPrice;
                $newPrice = $newSalePrice;
                $newSalePrice = $tmp;
            }

            if ($product->price != $newPrice || $product->sale_price != $newSalePrice) {
                $product->price = $newPrice;
                $product->sale_price = $newSalePrice;
                $product->saveQuietly();
                $this->info("   💰 [SP #{$product->id}] Đã sửa giá: " . number_format($newPrice, 0, ',', '.') . " đ");
            }

            $hasCategories = $product->categories()->exists();
            $hasStore = $store ? ($product->store_id == $store->id) : true;
            $hasSku = !empty($product->sku) && Str::startsWith($product->sku, 'LKAM-');
            $hasValidPrice = $product->price >= 1000;

            // Nếu sản phẩm đã đầy đủ (đã có ảnh hợp lệ trên đĩa, có Brand, có Danh mục, có Cửa hàng, có SKU LKAM, có giá chuẩn) và KHÔNG dùng --force-image: BỎ QUA NGAY!
            if (!$this->option('force-image') && $hasValidLocalImage && $product->brand_id == $brand->id && $hasCategories && $hasStore && $hasSku && $hasValidPrice) {
                $this->ensureAllThumbnailsExist($currentImg);
                $this->line("⏭️ [SP #{$product->id}] Bỏ qua: {$cleanName} (Đã import & đồng bộ đầy đủ)");
                continue;
            }

            $detectedCount++;
            $this->line("--------------------------------------------------");
            $this->line("👉 [SP #{$product->id}] Nguồn Shopcom: {$cleanName}");

            // Gán Thương hiệu
            $product->brand_id = $brand->id;

            // Gán Cửa hàng "Linh Kiện Anh Mập"
            if ($store) {
                $product->store_id = $store->id;
            }

            // Gán / Cập nhật Mã SKU chuẩn LKAM-{ID}
            if (empty($product->sku) || !Str::startsWith($product->sku, 'LKAM-')) {
                $sku = 'LKAM-' . str_pad($product->id, 6, '0', STR_PAD_LEFT);
                if (Product::where('sku', $sku)->where('id', '!=', $product->id)->exists()) {
                    $sku = 'LKAM-' . strtoupper(Str::random(3)) . '-' . $product->id;
                }
                $product->sku = $sku;
            }
            $this->line("   🏪 Cửa hàng: " . ($store ? $store->name : 'N/A') . " | 🏷️ SKU: {$product->sku}");

            // Khớp nối Danh mục
            $catIds = $this->detectCategoryIds($cleanName, $allCategories);
            if (!empty($catIds)) {
                $product->categories()->sync($catIds);
                $categoryFixedCount++;
                $catNames = ProductCategory::whereIn('id', $catIds)->pluck('name')->implode(', ');
                $this->line("   📁 Danh mục: {$catNames}");

                // Gán Bộ sưu tập theo danh mục
                $collectionIds = [$defaultCollection->id];
                foreach ($catIds as $cId) {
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

            // Gán nhãn Hot
            if ($labelHot) {
                $product->productLabels()->sync([$labelHot->id]);
            }

            // Cập nhật Tồn kho
            $product->with_storehouse_management = true;
            $product->quantity = 1000000;
            $product->allow_checkout_when_out_of_stock = true;
            $product->stock_status = StockStatusEnum::IN_STOCK;

            $needsImages = false;

            // Chỉ tìm và tải ảnh nếu người dùng chỉ định --force-image hoặc ảnh hiện tại chưa có/lỗi
            if ($this->option('force-image') || !$hasValidLocalImage) {
                $needsImages = true;
            }

            // Nếu cần tải/bổ sung ảnh: Tìm lại toàn bộ ảnh gốc từ Shopcom
            if ($needsImages) {
                $this->line("   🔍 Đang tìm kiếm trọn bộ Gallery trên Shopcom cho: {$cleanName}...");
                $shopcomImageUrls = $this->searchProductImagesOnShopcom($cleanName);

                if (!empty($shopcomImageUrls)) {
                    $this->info("   📸 Tìm thấy " . count($shopcomImageUrls) . " hình ảnh từ Shopcom! Đang tải, đổi tên SEO & sinh thumbnails...");
                    $downloadedPaths = $this->downloadAndProcessMultipleImages($shopcomImageUrls, $cleanName, $mediaFolder->id);

                    if (!empty($downloadedPaths)) {
                        $product->image = $downloadedPaths[0];
                        $product->images = $downloadedPaths;
                        $imageFixedCount++;
                        $this->info("   🖼️ Đã lưu thành công " . count($downloadedPaths) . " hình ảnh vào Gallery & Media!");
                    } else {
                        $this->warn("   ⚠️ Tải ảnh thất bại từ Shopcom.");
                    }
                } else {
                    $this->warn("   ⚠️ Không tìm thấy ảnh trên Shopcom cho sản phẩm này.");
                    // Đảm bảo tạo đầy đủ thumbnails cho các ảnh hiện có để không vỡ giao diện
                    foreach ($currentImages as $img) {
                        $this->ensureAllThumbnailsExist($img);
                    }
                }
            } else {
                // Đảm bảo có đầy đủ thumbnails 150x150, 300x300, 790x510 cho toàn bộ ảnh hiện có
                foreach ($currentImages as $img) {
                    $this->ensureAllThumbnailsExist($img);
                    $this->ensureMediaFileRecord($img, $cleanName, $mediaFolder->id);
                }
            }

            $product->save();
            $updatedCount++;

            unset($currentImages, $downloadedPaths, $shopcomImageUrls);
            if ($detectedCount % 5 === 0) {
                gc_collect_cycles();
            }
        }

        // Tự động quét và sửa toàn bộ giá sai trong hệ thống
        try {
            \Illuminate\Support\Facades\Artisan::call('mer:fix-prices');
        } catch (\Throwable $e) {}

        // Xóa cache
        try {
            if (class_exists(ProductCacheService::class)) {
                app(ProductCacheService::class)->flush();
            }
        } catch (\Throwable $e) {}

        $this->info("\n==================================================");
        $this->info("✅ HOÀN TẤT ĐỒNG BỘ:");
        $this->info("- Tổng số sản phẩm nguồn Shopcom phát hiện: {$detectedCount}");
        $this->info("- Số sản phẩm đã cập nhật thông tin: {$updatedCount}");
        $this->info("- Số sản phẩm đã đồng bộ Gallery ảnh & sinh đủ Thumbnails: {$imageFixedCount}");
        $this->info("- Số sản phẩm đã phân loại Danh mục: {$categoryFixedCount}");
        $this->info("==================================================");

        return self::SUCCESS;
    }

    /**
     * Sinh danh sách từ khóa tìm kiếm thông minh từ tên sản phẩm
     */
    protected function getSearchQueries(string $cleanName): array
    {
        $raw = preg_replace('/[–—\-\(\)\[\]\{\}\/\\\\\+\.,;:]+/u', ' ', $cleanName);
        $raw = preg_replace('/\s+/', ' ', trim($raw));
        $words = array_values(array_filter(explode(' ', $raw)));

        $queries = [];

        // 1. Tìm theo thương hiệu + Model nổi bật (ví dụ: Dell Precision Tower 7960, HP Workstation Z440, Kingston DDR4)
        $brandKeywords = ['Dell', 'HP', 'Lenovo', 'Asus', 'Acer', 'Kingston', 'Centaur', 'Corsair', 'Gigabyte', 'MSI', 'Intel', 'AMD'];
        foreach ($brandKeywords as $bk) {
            $pos = mb_stripos($raw, $bk);
            if ($pos !== false) {
                $sub = trim(mb_substr($raw, $pos));
                $subWords = explode(' ', $sub);
                if (count($subWords) >= 3) {
                    $queries[] = implode(' ', array_slice($subWords, 0, 4));
                    $queries[] = implode(' ', array_slice($subWords, 0, 3));
                }
            }
        }

        // 2. Nếu có mã model hoặc ký hiệu riêng (ví dụ: Z440, Z640, 7960, 5810, 400 G1, KVR26S19S6, PICK 650W)
        if (preg_match('/([A-Za-z0-9]{2,}\s*[0-9]{3,}|[A-Za-z0-9]{4,})/i', $raw, $m)) {
            $queries[] = trim($m[0]);
        }

        // 3. 4 từ đầu tiên
        if (count($words) >= 4) {
            $queries[] = implode(' ', array_slice($words, 0, 4));
        }

        // 4. 3 từ đầu tiên
        if (count($words) >= 3) {
            $queries[] = implode(' ', array_slice($words, 0, 3));
        }

        // 5. Toàn bộ tên (tối đa 5 từ)
        $queries[] = implode(' ', array_slice($words, 0, 5));

        return array_unique(array_filter($queries));
    }

    /**
     * Tìm kiếm và trả về TOÀN BỘ link ảnh trong Gallery của sản phẩm trên Shopcom
     */
    protected function searchProductImagesOnShopcom(string $cleanName): array
    {
        $queries = $this->getSearchQueries($cleanName);
        $productUrls = [];
        $allImageUrls = [];

        // 1. Thử URL trực tiếp theo slug sản phẩm
        $slug = Str::slug($cleanName);
        if (!empty($slug)) {
            $productUrls[] = 'https://shopcom.vn/san-pham/' . $slug . '/';
        }

        // 2. Thử qua WordPress REST API để lấy trực tiếp URL sản phẩm ($item['link']) và media
        foreach ($queries as $query) {
            try {
                $apiUrl = 'https://shopcom.vn/wp-json/wp/v2/product?search=' . urlencode($query) . '&_embed=1&per_page=3';
                $res = Http::withHeaders([
                    'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                    'Referer'    => 'https://shopcom.vn/',
                ])->timeout(8)->get($apiUrl);

                if ($res->successful()) {
                    $items = $res->json();
                    if (is_array($items) && !empty($items)) {
                        foreach ($items as $item) {
                            if (!empty($item['link'])) {
                                $productUrls[] = $item['link'];
                            }

                            // Ảnh featured
                            $featured = $item['_embedded']['wp:featuredmedia'][0] ?? null;
                            if ($featured) {
                                $src = $featured['source_url']
                                    ?? ($featured['media_details']['sizes']['full']['source_url'] ?? null);
                                if ($src && !Str::contains($src, ['Artboard', 'logo'])) {
                                    $allImageUrls[] = $src;
                                }
                            }

                            // Quét attachments của sản phẩm qua REST API
                            if (!empty($item['id'])) {
                                try {
                                    $mediaRes = Http::withHeaders([
                                        'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                                        'Referer'    => 'https://shopcom.vn/',
                                    ])->timeout(6)->get('https://shopcom.vn/wp-json/wp/v2/media?parent=' . $item['id']);

                                    if ($mediaRes->successful()) {
                                        $mediaItems = $mediaRes->json();
                                        if (is_array($mediaItems)) {
                                            foreach ($mediaItems as $mItem) {
                                                if (!empty($mItem['source_url']) && !Str::contains($mItem['source_url'], ['Artboard', 'logo'])) {
                                                    $allImageUrls[] = $mItem['source_url'];
                                                }
                                            }
                                        }
                                    }
                                } catch (\Throwable $e) {}
                            }
                        }

                        if (!empty($productUrls) || !empty($allImageUrls)) {
                            break;
                        }
                    }
                }
            } catch (\Throwable $e) {}
        }

        // 3. Nếu chưa có productUrls, thử tìm kiếm HTML search
        if (empty($productUrls)) {
            foreach ($queries as $query) {
                $searchUrl = 'https://shopcom.vn/?s=' . urlencode($query) . '&post_type=product';
                try {
                    $res = Http::withHeaders([
                        'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                        'Referer'    => 'https://shopcom.vn/',
                    ])->timeout(10)->get($searchUrl);

                    if ($res->successful()) {
                        $crawler = new Crawler($res->body());

                        // Nếu redirect thẳng vào trang sản phẩm
                        if ($crawler->filter('.woocommerce-product-gallery')->count() > 0) {
                            $productUrls[] = $searchUrl;
                            break;
                        }

                        // Nếu là danh sách sản phẩm, lấy link của sản phẩm đầu tiên
                        $firstLink = $crawler->filter('.product-small .product-title a, .product-small a.woocommerce-LoopProduct-link')->first();
                        if ($firstLink->count() > 0) {
                            $href = $firstLink->attr('href');
                            if ($href) {
                                $productUrls[] = $href;
                                break;
                            }
                        }
                    }
                } catch (\Throwable $e) {}
            }
        }

        $productUrls = array_unique(array_filter($productUrls));

        // 4. Bóc tách TẤT CẢ hình ảnh từ các trang chi tiết sản phẩm tìm được
        foreach ($productUrls as $pUrl) {
            $extracted = $this->extractAllImagesFromProductPage($pUrl);
            $allImageUrls = array_merge($allImageUrls, $extracted);
            if (!empty($allImageUrls)) {
                break;
            }
        }

        // Làm sạch và lọc trùng lặp
        $finalImages = [];
        foreach ($allImageUrls as $img) {
            if (empty($img) || Str::startsWith($img, 'data:') || Str::contains($img, ['Artboard', 'logo', 'Frame-', 'maychu.svg', 'icon'])) {
                continue;
            }

            // Loại bỏ các hậu tố kích thước như -247x296, -510x510, -100x100 để lấy ảnh gốc kích thước cao nhất
            $cleanOriginal = preg_replace('/-\d+x\d+(\.[a-zA-Z0-9]+)$/', '$1', $img);
            $finalImages[] = $cleanOriginal;
        }

        return array_values(array_unique($finalImages));
    }

    /**
     * Bóc tách toàn bộ Gallery hình ảnh từ trang chi tiết sản phẩm Shopcom
     */
    protected function extractAllImagesFromProductPage(string $url): array
    {
        $images = [];

        try {
            $response = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Referer'    => 'https://shopcom.vn/',
            ])->timeout(12)->get($url);

            if (!$response->successful()) {
                return [];
            }

            $crawler = new Crawler($response->body());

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

            // 3. Nếu vẫn trống, quét thẻ og:image và img.wp-post-image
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

        return array_values(array_unique(array_filter($images)));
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

                // Đổi tên ảnh: ảnh 1 là {slug}.{ext}, ảnh 2 là {slug}-2.{ext}, ...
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
     * Đảm bảo TOÀN BỘ thumbnail (150x150, 300x300, 790x510) tồn tại cho ảnh trên đĩa
     */
    protected function ensureAllThumbnailsExist(string $relativePath): void
    {
        try {
            $fileName = pathinfo($relativePath, PATHINFO_FILENAME);
            $extension = pathinfo($relativePath, PATHINFO_EXTENSION);
            $dir = pathinfo($relativePath, PATHINFO_DIRNAME);
            $prefix = ($dir !== '.' ? $dir . '/' : '');

            $mainPath = file_exists(storage_path('app/public/' . $relativePath))
                ? storage_path('app/public/' . $relativePath)
                : public_path('storage/' . $relativePath);

            if (!file_exists($mainPath)) {
                return;
            }

            $sizes = [
                '150x150',
                '300x300',
                '790x510',
            ];

            $missing = false;
            foreach ($sizes as $sizeStr) {
                $thumbDiskPath = storage_path('app/public/' . $prefix . $fileName . '-' . $sizeStr . '.' . $extension);
                $thumbPublicPath = public_path('storage/' . $prefix . $fileName . '-' . $sizeStr . '.' . $extension);

                if (!file_exists($thumbDiskPath) || !file_exists($thumbPublicPath)) {
                    $missing = true;
                    break;
                }
            }

            if (!$missing) {
                return;
            }

            $contents = @file_get_contents($mainPath);
            if ($contents) {
                $this->generateThumbnails($contents, $fileName, $prefix, $extension);
                unset($contents);
            }
        } catch (\Throwable $e) {}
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
    protected function detectCategoryIds(string $productName, $allCategories = null): array
    {
        return \Botble\Mer\Services\CategoryHierarchyService::syncHierarchy([], $productName);
    }
}
