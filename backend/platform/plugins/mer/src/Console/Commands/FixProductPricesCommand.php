<?php

namespace Botble\Mer\Console\Commands;

use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Services\ProductCacheService;
use Botble\Mer\Services\ProductTaxonomyService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class FixProductPricesCommand extends Command
{
    protected $signature = 'mer:fix-prices {--force : Cưỡng chế chuẩn hóa toàn bộ giá}';
    protected $description = 'Chuẩn hóa toàn bộ giá sản phẩm: quy đổi giá USD demo (<1000) x25.000 VNĐ, sửa giá thiếu 3 số 0 (<50.000) và chuẩn hóa sale_price';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_fix_prices');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('🚀 Bắt đầu quét & chuẩn hóa giá toàn bộ sản phẩm trong hệ thống...');

        $products = DB::table('ec_products')->get();
        $this->info("✓ Tìm thấy {$products->count()} sản phẩm và biến thể cần kiểm tra.");

        $updatedCount = 0;

        foreach ($products as $p) {
            $changed = false;
            $price = (float) $p->price;
            $salePrice = (float) $p->sale_price;
            $oldPrice = $price;
            $oldSalePrice = $salePrice;

            $textToSearch = ($p->content ?? '') . ' ' . ($p->description ?? '');
            $newPrice = ProductTaxonomyService::normalizePrice($price, $p->name, $textToSearch);
            $newSalePrice = $salePrice > 0 ? ProductTaxonomyService::normalizePrice($salePrice, $p->name) : 0;

            if ($newPrice != $price || $newSalePrice != $salePrice) {
                $price = $newPrice;
                $salePrice = $newSalePrice;
                $changed = true;
            }

            // Chuẩn hóa logic giữa Price (giá gốc) và Sale Price (giá khuyến mại)
            if ($salePrice > 0 && $price > 0 && $salePrice >= $price) {
                $temp = $price;
                $price = $salePrice;
                $salePrice = $temp;
                $changed = true;
            }

            // Nếu price == 0 nhưng sale_price > 0 -> đưa sale_price về price
            if ($price == 0 && $salePrice > 0) {
                $price = $salePrice;
                $salePrice = 0;
                $changed = true;
            }

            if ($changed) {
                DB::table('ec_products')->where('id', $p->id)->update([
                    'price' => $price,
                    'sale_price' => $salePrice,
                ]);

                $updatedCount++;
                $this->line("✓ [ID: {$p->id}] {$p->name}");
                $this->line("   - Giá gốc: " . number_format($oldPrice) . " đ ➔ " . number_format($price) . " đ");
                if ($salePrice > 0 || $oldSalePrice > 0) {
                    $this->line("   - Giá KM:  " . number_format($oldSalePrice) . " đ ➔ " . number_format($salePrice) . " đ");
                }
            }
        }

        // Xóa cache sản phẩm
        try {
            if (class_exists(ProductCacheService::class)) {
                app(ProductCacheService::class)->flush();
            }
            \Illuminate\Support\Facades\Cache::flush();
        } catch (\Throwable $e) {
            // Ignore
        }

        $this->info("======================================================");
        $this->info("🎉 HOÀN TẤT: Đã chuẩn hóa giá cho {$updatedCount} sản phẩm!");
        $this->info("======================================================");

        return self::SUCCESS;
    }
}
