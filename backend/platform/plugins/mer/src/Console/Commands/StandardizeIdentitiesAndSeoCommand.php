<?php

namespace Botble\Mer\Console\Commands;

use Botble\Blog\Models\Post;
use Botble\Ecommerce\Models\Order;
use Botble\Ecommerce\Models\Product;
use Botble\Mer\Services\MerSeoService;
use Botble\Slug\Models\Slug;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

class StandardizeIdentitiesAndSeoCommand extends Command
{
    protected $signature = 'mer:standardize-seo {--force : Bắt buộc chuẩn hóa lại cả các bản ghi đã có}';

    protected $description = 'Chuẩn hóa định danh (ID, UUID, Slug) và Meta Box SEO (Title, Description, Canonical, Schema, OG) cho toàn bộ Sản phẩm, Bài viết và Đơn hàng';

    public function handle(): int
    {
        $this->info('🚀 Bắt đầu quá trình Chuẩn Hóa Định Danh & SEO Meta Box...');
        $force = (bool) $this->option('force');

        $stats = MerSeoService::standardizeAll($force);

        $this->line("📦 Đã gán UUID bảo mật cho {$stats['orders_uuid']} đơn hàng.");
        $this->line("🛍️ Đã chuẩn hóa: {$stats['products_uuid']} UUID, {$stats['products_slug']} Slugs, {$stats['products_seo']} SEO Meta cho Sản phẩm.");
        $this->line("📝 Đã chuẩn hóa: {$stats['posts_uuid']} UUID, {$stats['posts_slug']} Slugs, {$stats['posts_seo']} SEO Meta cho Bài viết.");

        $this->info('✅ HOÀN TẤT: Toàn bộ dữ liệu ID, UUID, Slug, Schema Rich Snippets và Meta Box SEO đã được chuẩn hóa phục vụ Quảng Cáo Ads!');

        return Command::SUCCESS;
    }
}
