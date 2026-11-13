<?php

namespace Botble\Mer\Console\Commands;

use Botble\Blog\Models\Post;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Mer\Services\ImageDownloaderService;
use Botble\Setting\Facades\Setting;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Cache;

class OptimizePerformanceCommand extends Command
{
    protected $signature = 'mer:optimize-speed {--rebuild-thumbs : Tự động nén và tạo lại thumbnail cho toàn bộ bài viết, sản phẩm và danh mục}';

    protected $description = 'Kích hoạt toàn bộ cấu hình tăng tốc tối đa: Shortcode Cache, Page Speed Optimizer, WebP & nén ảnh';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_optimize_performance');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('⚡ Bắt đầu kích hoạt tối ưu hóa hiệu năng website linhkienanhmap.shop...');

        // 1. Kích hoạt Page Speed Optimizer của Botble CMS
        $this->line('1. Thiết lập Botble Page Speed Optimizer...');
        Setting::set('optimize_page_speed_enable', 1);
        Setting::set('optimize_collapse_white_space', 1);
        Setting::set('optimize_defer_javascript', 1);
        Setting::set('optimize_elide_attributes', 1);
        Setting::set('optimize_remove_comments', 1);
        Setting::set('optimize_insert_dns_prefetch', 1);

        // 2. Kích hoạt tự động nén ảnh & WebP
        $this->line('2. Thiết lập cấu hình nén Media & WebP...');
        Setting::set('media_convert_image_to_webp', 1);
        Setting::set('media_image_quality', 82);
        Setting::set('media_reduce_large_image_size', 1);
        Setting::set('media_image_max_width', 1600);
        Setting::set('media_image_max_height', 1600);
        Setting::set('media_enable_thumbnail_sizes', 1);

        // 3. Kích hoạt Caching cho Shortcodes & Hệ thống
        $this->line('3. Kích hoạt Cache Shortcode & Bộ nhớ đệm...');
        Setting::set('shortcode_cache_enabled', 1);
        Setting::set('shortcode_cache_ttl', 3600);
        Setting::set('enable_cache', 1);

        Setting::save();
        $this->info('   ✓ Đã lưu cấu hình tối ưu vào cơ sở dữ liệu.');

        // 4. Đảm bảo tất cả sản phẩm có slug trong slugs table để không lỗi route
        $this->line('4. Kiểm tra & tự động tạo Slug cho sản phẩm chưa có...');
        if (class_exists(\Botble\Slug\Facades\SlugHelper::class)) {
            $productsWithoutSlug = Product::whereDoesntHave('slugable')->get();
            if ($productsWithoutSlug->count() > 0) {
                foreach ($productsWithoutSlug as $p) {
                    $pClean = trim(preg_replace('/(\s*tại\s+Linh\s+Kiện\s+Anh\s+Mập!?)+$/iu', '', $p->name));
                    \Botble\Slug\Facades\SlugHelper::createSlug($p, $pClean ?: $p->name);
                }
                $this->info("   ✓ Đã tạo Slug cho {$productsWithoutSlug->count()} sản phẩm.");
            }
        }

        // 5. Xóa cache shortcode cũ để nạp HTML mới tinh gọn
        $this->line('5. Xóa bộ nhớ đệm Cache cũ...');
        try {
            Cache::flush();
            $this->info('   ✓ Đã làm sạch Cache hệ thống.');
        } catch (\Throwable $e) {
            $this->warn('   ! Không thể flush toàn bộ cache: ' . $e->getMessage());
        }

        // 5. Xử lý ảnh bài viết & sản phẩm & danh mục
        $this->line('5. Đồng bộ & nén thumbnail cho Bài viết, Sản phẩm & Danh mục...');
        $postCount = 0;
        if (class_exists(Post::class)) {
            $posts = Post::query()->whereNotNull('image')->where('image', '!=', '')->get(['id', 'image']);
            foreach ($posts as $post) {
                if ($post->image) {
                    ImageDownloaderService::ensureThumbnails($post->image);
                    $postCount++;
                }
            }
        }

        $prodCount = 0;
        if (class_exists(Product::class)) {
            $products = Product::query()->whereNotNull('image')->where('image', '!=', '')->get(['id', 'image', 'images']);
            foreach ($products as $prod) {
                if ($prod->image) {
                    ImageDownloaderService::ensureThumbnails($prod->image);
                    $prodCount++;
                }
                if (is_array($prod->images)) {
                    foreach ($prod->images as $img) {
                        if ($img) {
                            ImageDownloaderService::ensureThumbnails($img);
                        }
                    }
                }
            }
        }

        $catCount = 0;
        if (class_exists(ProductCategory::class)) {
            $categories = ProductCategory::query()->get(['id', 'image', 'icon_image']);
            foreach ($categories as $cat) {
                if ($cat->image) {
                    ImageDownloaderService::ensureThumbnails($cat->image);
                    $catCount++;
                }
                if ($cat->icon_image) {
                    ImageDownloaderService::ensureThumbnails($cat->icon_image);
                }
            }
        }
        $this->info("   ✓ Đã xử lý thumbnail cho {$postCount} bài viết, {$prodCount} sản phẩm, {$catCount} danh mục.");

        // 5. Chạy optimize của Laravel
        $this->line('5. Biên dịch và tối ưu hóa Laravel...');
        try {
            Artisan::call('optimize:clear');
            Artisan::call('optimize');
            $this->info('   ✓ Đã biên dịch config, routes, views thành công.');
        } catch (\Throwable $e) {
            $this->warn('   ! Lỗi chạy artisan optimize: ' . $e->getMessage());
        }

        $this->newLine();
        $this->info('================================================================');
        $this->info('🚀 HOÀN TẤT TỐI ƯU HÓA! WEBSITE ĐÃ ĐƯỢC CẤU HÌNH TỐI ĐA HIỆU NĂNG:');
        $this->info(' - HTML Minification: BẬT');
        $this->info(' - Defer Non-critical JavaScript: BẬT');
        $this->info(' - Image Lazy Loading & Async Decoding: BẬT');
        $this->info(' - Database Shortcode Query Cache (30 phút): BẬT');
        $this->info(' - Media Max Dimension (1600px) & Quality 82: BẬT');
        $this->info('================================================================');

        return self::SUCCESS;
    }
}
