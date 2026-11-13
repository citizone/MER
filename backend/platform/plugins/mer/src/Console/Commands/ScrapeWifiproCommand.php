<?php

namespace Botble\Mer\Console\Commands;

use Botble\Base\Facades\MetaBox;
use Botble\Ecommerce\Enums\StockStatusEnum;
use Botble\Ecommerce\Models\Brand;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Ecommerce\Models\ProductCollection;
use Botble\Ecommerce\Models\ProductLabel;
use Botble\Ecommerce\Models\ProductTag;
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

class ScrapeWifiproCommand extends Command
{
    protected $signature = 'mer:scrape-wifipro 
                            {--force : Bỏ qua kiểm tra bật/tắt trong cấu hình}
                            {--sync-categories-only : Chỉ quét và đồng bộ danh mục Category và SEO}
                            {--category= : URL danh mục cụ thể cần quét}
                            {--limit=0 : Số lượng sản phẩm tối đa (0 = Toàn bộ hơn 1000 sản phẩm)}';

    protected $description = 'Tự động thu thập Category, SEO, Meta Keywords, Toàn bộ Sản phẩm & Gallery ảnh chất lượng cao từ Wifiprovn.com';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_scrape_wifipro');
        parent::__construct();
    }

    protected array $visitedUrls = [];

    public function handle(): int
    {
        @ini_set('memory_limit', '-1');
        @set_time_limit(0);
        if (function_exists('gc_enable')) {
            gc_enable();
        }

        $this->info('🚀 Bắt đầu tiến trình thu thập dữ liệu toàn diện từ Wifiprovn.com...');

        if (!$this->option('force') && !setting('mer_scrape_wifipro_enabled', 0)) {
            $this->warn('Tính năng quét Wifipro đang tắt trong cài đặt. Dùng --force để chạy trực tiếp.');
            return self::SUCCESS;
        }

        // 1. Khởi tạo Brand "Linh Kiện Anh Mập"
        $brand = Brand::firstOrCreate(
            ['name' => 'Linh Kiện Anh Mập'],
            [
                'description' => 'Thương hiệu phân phối Thiết bị mạng & Wifi Linh Kiện Anh Mập uy tín chính hãng',
                'status' => 'published',
            ]
        );

        // 2. Tìm/Gán Marketplace Store
        $store = null;
        if (class_exists(\Botble\Marketplace\Models\Store::class)) {
            $store = \Botble\Marketplace\Models\Store::where('name', 'Linh Kiện Anh Mập')
                ->orWhere('name', 'LIKE', '%Linh Kiện Anh Mập%')
                ->first();
            if (!$store) {
                $store = \Botble\Marketplace\Models\Store::first();
            }
        }

        // 3. Khởi tạo Nhãn Hot & Bộ sưu tập
        $labelHot = ProductLabel::firstOrCreate(
            ['name' => 'Hot'],
            ['color' => '#ff0000', 'status' => 'published']
        );

        $defaultCollection = ProductCollection::where('name', 'Thiết Bị Mạng & Wifi Bán Chạy')
            ->orWhere('name', 'Thiết Bị Mạng &amp; Wifi Bán Chạy')
            ->orWhere('slug', 'thiet-bi-mang-wifi-ban-chay')
            ->orWhere('slug', 'LIKE', 'thiet-bi-mang-wifi-ban-chay%')
            ->first();

        if (!$defaultCollection) {
            $defaultCollection = ProductCollection::create([
                'name' => 'Thiết Bị Mạng & Wifi Bán Chạy',
                'slug' => 'thiet-bi-mang-wifi-ban-chay',
                'description' => 'Thiết bị mạng, switch, router, wifi chuyên dụng bán chạy tại Linh Kiện Anh Mập',
                'status' => 'published',
            ]);
        }

        // 4. Thư mục Media
        $mediaFolder = MediaFolder::firstOrCreate(
            ['slug' => 'products'],
            ['name' => 'products', 'user_id' => 0]
        );

        // Tự động phát hiện toàn bộ danh mục từ Menu và hệ thống Wifiprovn.com
        if ($specificCategory = $this->option('category')) {
            $categoryUrls = [$specificCategory];
        } else {
            $categoryUrls = $this->discoverAllCategoryUrls();
        }

        $this->info('📡 Đã tìm thấy ' . count($categoryUrls) . ' danh mục sản phẩm cần thu thập.');

        // GIAI ĐOẠN 1: Quét và đồng bộ toàn bộ Danh mục (Category) + SEO Meta
        $this->info('📂 Giai đoạn 1: Quét và đồng bộ Danh mục (Categories) & SEO Metadata...');
        $allCategories = $this->syncAllCategoriesFromWifipro($categoryUrls);
        $this->info('✓ Đã đồng bộ cấu trúc Danh mục: ' . count($allCategories) . ' danh mục sẵn sàng.');

        if ($this->option('sync-categories-only')) {
            $this->info('✅ Đã hoàn tất đồng bộ Danh mục & SEO Metadata.');
            return self::SUCCESS;
        }

        // GIAI ĐOẠN 2: Quét danh sách sản phẩm và chi tiết từng sản phẩm
        $maxLimit = (int) $this->option('limit');
        if ($maxLimit <= 0) {
            $this->info('📦 Giai đoạn 2: Thu thập TOÀN BỘ sản phẩm (không giới hạn số lượng)...');
        } else {
            $this->info("📦 Giai đoạn 2: Thu thập tối đa {$maxLimit} sản phẩm...");
        }

        $processedCount = 0;

        foreach ($categoryUrls as $catUrl) {
            if ($maxLimit > 0 && $processedCount >= $maxLimit) {
                break;
            }

            $this->line("📡 Đang duyệt phân trang danh mục: {$catUrl}");
            $productUrls = $this->extractProductUrlsFromCategory($catUrl);
            $this->info("   Tìm thấy " . count($productUrls) . " sản phẩm từ danh mục này.");

            foreach ($productUrls as $prodUrl) {
                if ($maxLimit > 0 && $processedCount >= $maxLimit) {
                    break;
                }

                if (isset($this->visitedUrls[$prodUrl])) {
                    continue;
                }
                $this->visitedUrls[$prodUrl] = true;

                $success = $this->scrapeSingleProduct(
                    $prodUrl,
                    $brand,
                    $store,
                    $labelHot,
                    $defaultCollection,
                    $mediaFolder
                );

                if ($success) {
                    $processedCount++;
                }

                // Nghỉ ngắn chống quá tải
                usleep(150000); // 0.15s
            }
        }

        $this->info("🎉 Hoàn tất! Đã xử lý tổng cộng {$processedCount} sản phẩm từ Wifiprovn.com vào Linh Kiện Anh Mập.");
        return self::SUCCESS;
    }

    /**
     * Quét và tạo/cập nhật toàn bộ Category cùng SEO metadata từ wifiprovn.com
     */
    protected function syncAllCategoriesFromWifipro(array $seedUrls): array
    {
        $categoriesMap = [];
        $existingCategories = ProductCategory::get();
        foreach ($existingCategories as $c) {
            $categoriesMap[Str::slug($c->name)] = $c;
        }

        $rootCat = \Botble\Mer\Services\CategoryHierarchyService::findOrCreateCategory('Thiết Bị Mạng & Wifi', 0, true);
        if ($rootCat) {
            $categoriesMap[Str::slug($rootCat->name)] = $rootCat;
        }

        // Quét trang chủ để lấy cấu trúc menu danh mục và submenu cha - con
        try {
            $resp = $this->fetchUrl('https://wifiprovn.com');
            if ($resp) {
                $crawler = new Crawler($resp);
                $crawler->filter('li.menu-item, li')->each(function (Crawler $liNode) use (&$categoriesMap, $rootCat) {
                    try {
                        $parentLink = $liNode->filterXPath('./a[contains(@href, "/muc-san-pham/")]');
                    } catch (\Throwable) {
                        return;
                    }
                    if ($parentLink->count() === 0) {
                        return;
                    }

                    $parentName = trim(strip_tags($parentLink->first()->text()));
                    if (empty($parentName) || strlen($parentName) < 2 || str_contains($parentName, 'http')) {
                        return;
                    }

                    // Danh mục Cấp 1 (Con của Thiết Bị Mạng & Wifi)
                    $parentCategory = \Botble\Mer\Services\CategoryHierarchyService::findOrCreateCategory(
                        $parentName,
                        $rootCat ? $rootCat->id : 0
                    );

                    if ($parentCategory) {
                        $categoriesMap[Str::slug($parentName)] = $parentCategory;

                        // Tìm danh mục cấp con (Submenu) bên trong
                        $subLinks = $liNode->filter('ul.sub-menu a[href*="/muc-san-pham/"], ul a[href*="/muc-san-pham/"]');
                        $subLinks->each(function (Crawler $subNode) use (&$categoriesMap, $parentCategory) {
                            $subName = trim(strip_tags($subNode->text()));
                            if (empty($subName) || strlen($subName) < 2 || $subName === $parentCategory->name) {
                                return;
                            }

                            // Danh mục Cấp 2 (Con của Cấp 1)
                            $subCategory = \Botble\Mer\Services\CategoryHierarchyService::findOrCreateCategory(
                                $subName,
                                $parentCategory->id
                            );

                            if ($subCategory) {
                                $categoriesMap[Str::slug($subName)] = $subCategory;
                            }
                        });
                    }
                });
            }
        } catch (\Throwable $e) {
            $this->warn('   ⚠️ Không thể nạp menu chính: ' . $e->getMessage());
        }

        return $categoriesMap;
    }

    /**
     * Tự động phát hiện và tổng hợp toàn bộ danh mục của Wifiprovn.com
     */
    protected function discoverAllCategoryUrls(): array
    {
        $baseCategories = [
            'https://wifiprovn.com/muc-san-pham/switch/',
            'https://wifiprovn.com/muc-san-pham/switch-tp-link/',
            'https://wifiprovn.com/muc-san-pham/cisco/',
            'https://wifiprovn.com/muc-san-pham/mikrotik/',
            'https://wifiprovn.com/muc-san-pham/thiet-bi-mang-ruijie/',
            'https://wifiprovn.com/muc-san-pham/wifi-chuyen-dung/',
            'https://wifiprovn.com/muc-san-pham/wifi-gia-dinh-mesh/',
            'https://wifiprovn.com/muc-san-pham/wifi-doanh-nghiep/',
            'https://wifiprovn.com/muc-san-pham/router-can-bang-tai/',
            'https://wifiprovn.com/muc-san-pham/firewall/',
            'https://wifiprovn.com/muc-san-pham/camera-quan-sat/',
            'https://wifiprovn.com/muc-san-pham/nas/',
            'https://wifiprovn.com/muc-san-pham/module-quang/',
            'https://wifiprovn.com/muc-san-pham/cap-mang/',
            'https://wifiprovn.com/muc-san-pham/aruba/',
            'https://wifiprovn.com/muc-san-pham/ubiquiti-unifi/',
            'https://wifiprovn.com/muc-san-pham/draytek/',
            'https://wifiprovn.com/muc-san-pham/grandstream/',
            'https://wifiprovn.com/muc-san-pham/cambium/',
            'https://wifiprovn.com/muc-san-pham/thiet-bi-phat-wifi-4g/',
            'https://wifiprovn.com/muc-san-pham/asus/',
            'https://wifiprovn.com/muc-san-pham/wifi-linksys-cao-cap/',
            'https://wifiprovn.com/muc-san-pham/wifi-netgear-cao-cap/',
            'https://wifiprovn.com/muc-san-pham/google-wifi/',
            'https://wifiprovn.com/muc-san-pham/wifi-tp-link-cao-cap/',
            'https://wifiprovn.com/muc-san-pham/xirrus/',
            'https://wifiprovn.com/muc-san-pham/server/',
            'https://wifiprovn.com/muc-san-pham/ups-bo-luu-dien/',
            'https://wifiprovn.com/muc-san-pham/phu-kien/',
        ];

        try {
            $html = $this->fetchUrl('https://wifiprovn.com');
            if ($html) {
                $crawler = new Crawler($html);
                $crawler->filter('a[href*="/muc-san-pham/"]')->each(function (Crawler $node) use (&$baseCategories) {
                    $href = trim((string) $node->attr('href'));
                    if (empty($href)) {
                        return;
                    }
                    if (str_starts_with($href, '//')) {
                        $href = 'https:' . $href;
                    } elseif (str_starts_with($href, '/')) {
                        $href = 'https://wifiprovn.com' . $href;
                    }
                    $clean = explode('?', $href)[0];
                    $clean = explode('#', $clean)[0];
                    $clean = rtrim($clean, '/') . '/';
                    if (str_contains($clean, '/muc-san-pham/') && !in_array($clean, $baseCategories, true)) {
                        $baseCategories[] = $clean;
                    }
                });
            }
        } catch (\Throwable $e) {
            $this->warn('   ⚠️ Không thể cào menu danh mục động: ' . $e->getMessage());
        }

        return array_values(array_unique($baseCategories));
    }

    /**
     * Trích xuất toàn bộ link sản phẩm từ 1 danh mục với phân trang sâu (page 1, 2, 3... đến hết)
     */
    protected function extractProductUrlsFromCategory(string $categoryUrl, int $maxPages = 40): array
    {
        $urls = [];
        $emptyStreak = 0;

        for ($page = 1; $page <= $maxPages; $page++) {
            $pUrl = $page === 1 ? rtrim($categoryUrl, '/') . '/' : rtrim($categoryUrl, '/') . "/page/{$page}/";
            $html = $this->fetchUrl($pUrl);
            if (!$html) {
                break;
            }

            $crawler = new Crawler($html);
            $pageUrls = [];

            // Các selector sản phẩm WooCommerce Flatsome phổ biến
            $crawler->filter('a[href*="/san-pham/"]')->each(function (Crawler $node) use (&$pageUrls) {
                $href = (string) $node->attr('href');
                if (empty($href)) {
                    return;
                }
                // Loại bỏ link giỏ hàng, wishlist hoặc filter
                if (str_contains($href, 'add-to-cart=') || str_contains($href, '#') || str_contains($href, '?')) {
                    $href = explode('?', $href)[0];
                }
                $href = rtrim($href, '/') . '/';
                if (str_contains($href, '/san-pham/') && !in_array($href, $pageUrls, true)) {
                    $pageUrls[] = $href;
                }
            });

            if (empty($pageUrls)) {
                $emptyStreak++;
                if ($emptyStreak >= 1) {
                    break;
                }
                continue;
            }

            // Kiểm tra nếu trang này chỉ chứa các link đã có (WooCommerce redirect trang vượt quá về trang 1)
            $newLinksCount = 0;
            foreach ($pageUrls as $pLink) {
                if (!in_array($pLink, $urls, true)) {
                    $urls[] = $pLink;
                    $newLinksCount++;
                }
            }

            if ($newLinksCount === 0 && $page > 1) {
                // Đã hết trang thực tế
                break;
            }

            $emptyStreak = 0;
            // Nghỉ ngắn giữa các trang danh mục
            usleep(100000); // 0.1s
        }

        return array_values(array_unique($urls));
    }

    /**
     * Cào chi tiết 1 sản phẩm: Category, Title, Price, Description, Content, SEO, Meta Keywords & Gallery ảnh
     */
    protected function scrapeSingleProduct(
        string $productUrl,
        Brand $brand,
        $store,
        ProductLabel $labelHot,
        ProductCollection $defaultCollection,
        MediaFolder $mediaFolder
    ): bool {
        $html = $this->fetchUrl($productUrl);
        if (!$html) {
            return false;
        }

        try {
            $crawler = new Crawler($html);

            // 1. Tên sản phẩm
            $titleNode = $crawler->filter('h1.product-title, h1.entry-title, h1');
            if ($titleNode->count() === 0) {
                return false;
            }
            $originalName = trim(strip_tags($titleNode->first()->text()));
            if (empty($originalName)) {
                return false;
            }

            $newName = $originalName . ' tại Linh Kiện Anh Mập!';

            // Kiểm tra chống trùng lặp: Nếu sản phẩm đã tồn tại thì BỎ QUA HOÀN TOÀN, không import lại
            $existingProduct = Product::where('name', $newName)
                ->orWhere('name', $originalName)
                ->orWhere('name', 'LIKE', '%' . $originalName . '%')
                ->first();

            if ($existingProduct) {
                $this->line("   ⏭️ Bỏ qua [{$originalName}]: Đã tồn tại trong hệ thống (ID: #{$existingProduct->id}).");
                return false;
            }

            // 2. Giá sản phẩm: Bóc tách chính xác tuyệt đối, tránh lỗi dải giá hoặc screen-reader-text
            [$regularPrice, $salePrice] = $this->extractAccuratePriceFromCrawler($crawler);

            // 3. SKU
            $sku = null;
            $skuNode = $crawler->filter('.sku_wrapper .sku, .sku');
            if ($skuNode->count() > 0) {
                $sku = trim($skuNode->first()->text());
            }

            // 4. Mô tả ngắn & Nội dung chi tiết
            $shortDesc = null;
            $shortDescNode = $crawler->filter('.woocommerce-product-details__short-description, .product-short-description');
            if ($shortDescNode->count() > 0) {
                $shortDesc = trim($shortDescNode->first()->html());
            }
            if (empty($shortDesc)) {
                $shortDesc = "Sản phẩm {$newName} chính hãng chất lượng cao. Đầy đủ CO/CQ, bảo hành uy tín tại hệ thống Linh Kiện Anh Mập.";
            }

            $content = null;
            $contentNode = $crawler->filter('#tab-description, .woocommerce-Tabs-panel--description, .entry-content');
            if ($contentNode->count() > 0) {
                $content = trim($contentNode->first()->html());
            }
            if (empty($content)) {
                $content = "<h3>Thông số kỹ thuật và tính năng nổi bật của {$newName}</h3><p>{$shortDesc}</p>";
            }

            // 5. Trích xuất SEO Metadata & Meta Keywords
            $seoTitle = $newName;
            $seoDescription = null;
            $seoKeywords = null;

            // Meta Description từ website gốc
            $metaDescNode = $crawler->filter('meta[name="description"], meta[property="og:description"]');
            if ($metaDescNode->count() > 0) {
                $seoDescription = trim($metaDescNode->first()->attr('content'));
            }
            if (empty($seoDescription)) {
                $seoDescription = "Mua {$newName} giá tốt nhất, hỗ trợ kỹ thuật tận tâm, giao hàng hỏa tốc tại Linh Kiện Anh Mập.";
            }

            // Meta Keywords từ website gốc
            $metaKeyNode = $crawler->filter('meta[name="keywords"]');
            if ($metaKeyNode->count() > 0) {
                $seoKeywords = trim($metaKeyNode->first()->attr('content'));
            }
            if (empty($seoKeywords)) {
                $seoKeywords = "{$originalName}, thiet bi mang, switch, router, wifi, linh kien anh map";
            }

            // 6. Trích xuất trọn bộ Gallery Ảnh độ nét cao nhất (HD / Full Resolution)
            $galleryImageUrls = [];

            // Ưu tiên 1: Link ảnh gốc trong thẻ <a> của gallery WooCommerce Flatsome
            $crawler->filter('.woocommerce-product-gallery__image a, .product-gallery a, .woocommerce-product-gallery a, .product-images a')->each(function (Crawler $a) use (&$galleryImageUrls) {
                $href = (string) $a->attr('href');
                if ($this->isValidImageUrl($href)) {
                    $galleryImageUrls[] = $href;
                }
            });

            // Ưu tiên 2: Ảnh đại diện chính & slide ảnh (data-large_image, srcset lớn nhất)
            $mainImgNode = $crawler->filter('.woocommerce-product-gallery__image img, .product-gallery img, .wp-post-image, .flickity-slider img');
            $mainImgNode->each(function (Crawler $img) use (&$galleryImageUrls) {
                $large = (string) ($img->attr('data-large_image') ?: $img->attr('data-large-image'));
                if ($this->isValidImageUrl($large)) {
                    $galleryImageUrls[] = $large;
                }

                $srcset = (string) $img->attr('srcset');
                if (!empty($srcset)) {
                    $bestFromSrcset = $this->extractLargestFromSrcset($srcset);
                    if ($bestFromSrcset && $this->isValidImageUrl($bestFromSrcset)) {
                        $galleryImageUrls[] = $bestFromSrcset;
                    }
                }

                $src = (string) ($img->attr('data-src') ?: $img->attr('src'));
                if ($this->isValidImageUrl($src)) {
                    $galleryImageUrls[] = $src;
                }
            });

            // Ưu tiên 3: Ảnh trong bài viết mô tả chi tiết & thông số kỹ thuật
            $crawler->filter('#tab-description img, .woocommerce-Tabs-panel--description img, .entry-content img')->each(function (Crawler $img) use (&$galleryImageUrls) {
                $src = (string) ($img->attr('data-large_image') ?: ($img->attr('data-src') ?: $img->attr('src')));
                if ($this->isValidImageUrl($src) && !str_contains($src, 'logo') && !str_contains($src, 'icon')) {
                    $galleryImageUrls[] = $src;
                }
            });

            // Chuẩn hóa và làm sạch thành ảnh HD nguyên bản (bỏ hậu tố thumbnail -300x300, -600x600...)
            $cleanedGallery = [];
            foreach ($galleryImageUrls as $gUrl) {
                $cleanedGallery[] = $this->getHighResImageUrl($gUrl);
            }
            $galleryImageUrls = array_values(array_unique(array_filter($cleanedGallery)));

            // 7. Tạo/Cập nhật đối tượng Product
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
            $product->description = $shortDesc;
            $product->content = $content;

            if (empty($product->sku) || !Str::startsWith($product->sku, 'LKAM-WF-')) {
                $product->sku = 'LKAM-WF-' . strtoupper(Str::random(6)) . rand(100, 999);
            }

            // Tồn kho: 1.000.000 + cho phép đặt hàng
            if (setting('mer_scrape_auto_inventory', 1)) {
                $product->with_storehouse_management = true;
                $product->quantity = 1000000;
                $product->allow_checkout_when_out_of_stock = true;
                $product->stock_status = StockStatusEnum::IN_STOCK;
            }

            // Tải trọn bộ Gallery ảnh về Media Library
            if (!empty($galleryImageUrls)) {
                $downloadedPaths = $this->downloadAndProcessMultipleImages($galleryImageUrls, $originalName, $mediaFolder->id);
                if (!empty($downloadedPaths)) {
                    $product->image = $downloadedPaths[0];
                    $product->images = json_encode(array_values($downloadedPaths));
                }
            }

            $product->save();

            // Định dạng lại SKU theo ID: LKAM-WF-{ID}
            $formattedSku = 'LKAM-WF-' . str_pad($product->id, 6, '0', STR_PAD_LEFT);
            if ($product->sku !== $formattedSku) {
                $product->sku = $formattedSku;
                $product->saveQuietly();
            }

            // 8. Tự động lưu SEO Metadata vào bảng meta_boxes
            MetaBox::saveMetaBoxData($product, 'seo_meta', [
                'seo_title' => $seoTitle,
                'seo_description' => $seoDescription,
                'seo_keywords' => $seoKeywords,
            ]);

            // 9. Tạo Slug chuẩn
            if (class_exists(\Botble\Slug\Facades\SlugHelper::class)) {
                \Botble\Slug\Facades\SlugHelper::createSlug($product, $originalName);
            }

            // 10. Phân loại Category
            $categoryIds = $this->detectCategoryIdsFromBreadcrumbs($crawler, $originalName);
            if (!empty($categoryIds)) {
                $product->categories()->sync($categoryIds);
            }

            // 11. Gán Collection, Tags, Labels
            $product->productCollections()->sync([$defaultCollection->id]);
            if ($labelHot) {
                $product->productLabels()->sync([$labelHot->id]);
            }

            $tags = explode(',', $seoKeywords);
            $tagIds = [];
            foreach (array_slice($tags, 0, 4) as $tagText) {
                $tagText = trim($tagText);
                if (mb_strlen($tagText) > 2) {
                    $tag = ProductTag::firstOrCreate(
                        ['name' => $tagText],
                        ['status' => 'published']
                    );
                    $tagIds[] = $tag->id;
                }
            }
            if (!empty($tagIds)) {
                $product->tags()->sync($tagIds);
            }

            $displayPrice = $salePrice > 0 ? $salePrice : $regularPrice;
            $galleryCount = is_array($product->images) ? count($product->images) : count($downloadedPaths ?? []);
            $this->line("   ✓ Đã lưu sản phẩm: {$newName} (Giá: " . number_format($displayPrice) . " đ | Gallery: {$galleryCount} ảnh)");
            return true;

        } catch (\Throwable $e) {
            $this->error("   ❌ Lỗi xử lý sản phẩm [{$productUrl}]: " . $e->getMessage());
            return false;
        }
    }

    /**
     * Nhận diện hoặc tự tạo Category từ Breadcrumb của trang sản phẩm
     */
    protected function detectCategoryIdsFromBreadcrumbs(Crawler $crawler, string $productName): array
    {
        $breadcrumbNames = [];

        // Trích xuất cây breadcrumb theo đúng thứ tự Cha -> Con
        $crawler->filter('.woocommerce-breadcrumb a, .breadcrumbs a, .posted_in a')->each(function (Crawler $node) use (&$breadcrumbNames) {
            $text = trim(strip_tags($node->text()));
            $href = (string) $node->attr('href');

            // Bỏ qua các mục điều hướng không phải danh mục
            if (empty($text) || in_array(mb_strtolower($text), ['trang chủ', 'home', 'san-pham', 'sản phẩm'])) {
                return;
            }

            if (str_contains($href, '/muc-san-pham/') || str_contains($href, '/category/') || str_contains($href, 'product-category')) {
                if (!in_array($text, $breadcrumbNames, true)) {
                    $breadcrumbNames[] = $text;
                }
            }
        });

        // Nếu breadcrumb chỉ có 1 cấp con, tự động thêm Root "Thiết Bị Mạng & Wifi" làm cha nếu phù hợp
        if (!empty($breadcrumbNames) && !in_array('Thiết Bị Mạng & Wifi', $breadcrumbNames, true)) {
            array_unshift($breadcrumbNames, 'Thiết Bị Mạng & Wifi');
        }

        // Tự động tìm hoặc tạo danh mục theo cây Cha - Con, gán parent_id chuẩn xác
        return \Botble\Mer\Services\CategoryHierarchyService::syncHierarchy($breadcrumbNames, $productName);
    }

    /**
     * Tải nhiều ảnh về lưu vào Media và đổi tên chuẩn SEO với chất lượng cao nhất
     */
    protected function downloadAndProcessMultipleImages(array $imageUrls, string $productName, int $folderId): array
    {
        $downloadedPaths = [];
        $slugName = Str::slug($productName);

        foreach (array_slice($imageUrls, 0, 10) as $index => $rawUrl) {
            if (str_starts_with($rawUrl, '//')) {
                $rawUrl = 'https:' . $rawUrl;
            }

            try {
                $extension = pathinfo((string) parse_url($rawUrl, PHP_URL_PATH), PATHINFO_EXTENSION);
                if (empty($extension) || !in_array(strtolower($extension), ['jpg', 'jpeg', 'png', 'webp', 'gif'])) {
                    $extension = 'jpg';
                }

                // Dùng hash của URL để tái sử dụng ảnh đã tải, tránh tải lại gây chậm
                $urlHash = substr(md5($rawUrl), 0, 8);
                $fileName = $slugName . '-' . ($index + 1) . '-' . $urlHash . '.' . $extension;
                $storagePath = 'products/' . $fileName;

                if (Storage::disk('public')->exists($storagePath)) {
                    $downloadedPaths[] = $storagePath;
                    continue;
                }

                // Tải ảnh: ưu tiên bản gốc Full Resolution trước, fallback bản raw
                $binary = $this->fetchImageBinary($rawUrl);
                if (!$binary || strlen($binary) < 500) {
                    continue;
                }

                Storage::disk('public')->put($storagePath, $binary);

                $mimeType = match (strtolower($extension)) {
                    'png' => 'image/png',
                    'webp' => 'image/webp',
                    'gif' => 'image/gif',
                    default => 'image/jpeg',
                };

                MediaFile::firstOrCreate(
                    ['url' => $storagePath],
                    [
                        'name' => pathinfo($fileName, PATHINFO_FILENAME),
                        'folder_id' => $folderId,
                        'mime_type' => $mimeType,
                        'size' => strlen($binary),
                        'user_id' => 0,
                    ]
                );

                $downloadedPaths[] = $storagePath;

            } catch (\Throwable) {
                // Tiếp tục với ảnh khác
            }
        }

        return $downloadedPaths;
    }

    /**
     * Tải nhị phân ảnh với cơ chế ưu tiên phiên bản High-Res gốc (Full Resolution)
     */
    protected function fetchImageBinary(string $rawUrl): ?string
    {
        $highResUrl = $this->getHighResImageUrl($rawUrl);
        $headers = [
            'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
            'Referer' => 'https://wifiprovn.com/',
        ];

        // Nếu có link ảnh gốc đã loại bỏ kích thước thumbnail (-300x300...), thử tải trước
        if ($highResUrl !== $rawUrl) {
            try {
                $resp = Http::withHeaders($headers)->timeout(10)->get($highResUrl);
                if ($resp->successful() && strlen($resp->body()) > 1000) {
                    return $resp->body();
                }
            } catch (\Throwable) {
                // Fallback xuống link gốc
            }
        }

        // Tải theo URL thông thường
        try {
            $resp = Http::withHeaders($headers)->timeout(10)->get($rawUrl);
            if ($resp->successful() && strlen($resp->body()) > 500) {
                return $resp->body();
            }
        } catch (\Throwable) {
            return null;
        }

        return null;
    }

    /**
     * Kiểm tra tính hợp lệ của URL ảnh
     */
    protected function isValidImageUrl(string $url): bool
    {
        $url = trim($url);
        if (empty($url) || str_starts_with($url, 'data:')) {
            return false;
        }

        $path = strtolower((string) parse_url($url, PHP_URL_PATH));
        $ext = pathinfo($path, PATHINFO_EXTENSION);

        return in_array($ext, ['jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp'], true);
    }

    /**
     * Bóc tách link ảnh có kích thước rộng nhất từ thuộc tính srcset của WordPress
     */
    protected function extractLargestFromSrcset(string $srcset): ?string
    {
        $parts = explode(',', $srcset);
        $bestUrl = null;
        $maxWidth = 0;

        foreach ($parts as $part) {
            $part = trim($part);
            if (preg_match('/^(\S+)\s+(\d+)w$/i', $part, $matches)) {
                $width = (int) $matches[2];
                if ($width > $maxWidth) {
                    $maxWidth = $width;
                    $bestUrl = $matches[1];
                }
            } elseif (preg_match('/^(\S+)\s+([\d\.]+)x$/i', $part, $matches)) {
                $density = (float) $matches[2];
                if ($density > $maxWidth) {
                    $maxWidth = (int) ($density * 1000);
                    $bestUrl = $matches[1];
                }
            }
        }

        return $bestUrl;
    }

    /**
     * Chuyển đổi URL ảnh thumbnail sang URL ảnh gốc chất lượng cao nhất của WordPress
     * (Bỏ hậu tố -300x300, -600x600, -1024x1024 để lấy master file)
     */
    protected function getHighResImageUrl(string $url): string
    {
        $url = trim($url);
        if (str_starts_with($url, '//')) {
            $url = 'https:' . $url;
        }

        // Tách query string nếu có
        $parts = explode('?', $url);
        $cleanPath = $parts[0];

        // Loại bỏ hậu tố kích thước của WordPress: -300x300.jpg -> .jpg
        $highResPath = preg_replace('/-\d+x\d+(\.[a-zA-Z0-9]+)$/i', '$1', $cleanPath);

        return $highResPath ?: $cleanPath;
    }

    /**
     * Bóc tách giá chuẩn xác từ trang chi tiết sản phẩm Wifiprovn
     */
    protected function extractAccuratePriceFromCrawler(Crawler $crawler): array
    {
        $regularPrice = 0;
        $salePrice = 0;

        try {
            $priceWrapper = $crawler->filter('.summary .price, .product-info .price, .price');
            if ($priceWrapper->count() === 0) {
                return [0, 0];
            }

            $htmlSnippet = $priceWrapper->first()->html();
            $cleanHtml = preg_replace('/<[^>]*class="[^"]*screen-reader-text[^"]*"[^>]*>.*?<\/[^>]+>/is', '', $htmlSnippet);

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

            if ($salePrice > 0 && $regularPrice > 0 && $salePrice >= $regularPrice) {
                $temp = $regularPrice;
                $regularPrice = $salePrice;
                $salePrice = $temp;
            }
        } catch (\Throwable $e) {}

        return [$regularPrice, $salePrice];
    }

    /**
     * Gửi request an toàn với timeout tối ưu
     */
    protected function fetchUrl(string $url): ?string
    {
        try {
            $resp = Http::withHeaders([
                'User-Agent' => 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
                'Referer' => 'https://wifiprovn.com/',
            ])->timeout(12)->get($url);

            if ($resp->successful()) {
                return $resp->body();
            }
        } catch (\Throwable $e) {
            $this->warn("   ⚠️ Lỗi kết nối [{$url}]: " . $e->getMessage());
        }

        return null;
    }
}
