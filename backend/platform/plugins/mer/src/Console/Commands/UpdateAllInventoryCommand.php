<?php

namespace Botble\Mer\Console\Commands;

use Botble\Ecommerce\Enums\StockStatusEnum;
use Botble\Ecommerce\Services\ProductCacheService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class UpdateAllInventoryCommand extends Command
{
    protected $signature = 'mer:update-all-inventory 
                            {--quantity=1000000 : Số lượng tồn kho cập nhật (mặc định: 1.000.000)} 
                            {--status=in_stock : Trạng thái kho hàng (in_stock hoặc on_backorder)} 
                            {--backorder : Gán trạng thái thành Đặt hàng trước (on_backorder)}';

    protected $description = 'Cập nhật tất cả sản phẩm về tồn kho 1.000.000 / Hàng đặt trước để khách hàng có thể đặt hàng';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_update_inventory');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('Đang cập nhật tồn kho cho tất cả sản phẩm...');

        $quantity = (int) $this->option('quantity');
        $status = $this->option('status');

        if ($this->option('backorder') || $status === 'on_backorder') {
            $stockStatus = StockStatusEnum::ON_BACKORDER;
        } else {
            $stockStatus = StockStatusEnum::IN_STOCK;
        }

        $count = DB::table('ec_products')->update([
            'with_storehouse_management' => 1,
            'quantity' => $quantity,
            'allow_checkout_when_out_of_stock' => 1,
            'stock_status' => $stockStatus,
        ]);

        try {
            if (class_exists(ProductCacheService::class)) {
                app(ProductCacheService::class)->flush();
            }
        } catch (\Throwable $e) {
            // Ignore if cache flush fails
        }

        $this->info("✅ Đã cập nhật thành công {$count} sản phẩm/biến thể!");
        $this->info("- Quản lý kho hàng: Bật");
        $this->info("- Số lượng tồn kho: " . number_format($quantity));
        $this->info("- Cho phép đặt hàng khi hết hàng: Có");
        $this->info("- Trạng thái kho: " . ($stockStatus === StockStatusEnum::ON_BACKORDER ? 'Đặt hàng trước (on_backorder)' : 'Còn hàng (in_stock)'));

        return self::SUCCESS;
    }
}
