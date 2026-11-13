<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        // 1. mer_warehouses: Bảng danh sách các kho hàng
        if (! Schema::hasTable('mer_warehouses')) {
            Schema::create('mer_warehouses', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 191);
                $table->string('code', 50)->unique();
                $table->string('phone', 50)->nullable();
                $table->string('email', 100)->nullable();
                $table->string('manager_name', 100)->nullable();
                $table->string('address', 255)->nullable();
                $table->string('city', 100)->nullable();
                $table->string('state', 100)->nullable();
                $table->string('country', 50)->default('VN');
                $table->string('type', 50)->default('standard'); // standard, fulfillment, retail_store, transit
                $table->boolean('is_default')->default(false);
                $table->string('status', 20)->default('active'); // active, inactive
                $table->text('notes')->nullable();
                $table->timestamps();
            });
        }

        // 2. mer_warehouse_inventory: Tồn kho sản phẩm theo từng kho
        if (! Schema::hasTable('mer_warehouse_inventory')) {
            Schema::create('mer_warehouse_inventory', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('warehouse_id');
                $table->unsignedBigInteger('product_id');
                $table->integer('quantity')->default(0); // Tồn kho thực tế
                $table->integer('reserved_quantity')->default(0); // Tồn kho đang giữ (đang giao/chờ xử lý)
                $table->integer('min_stock')->default(0); // Ngưỡng tồn tối thiểu cảnh báo
                $table->integer('max_stock')->nullable(); // Sức chứa tối đa
                $table->string('shelf_location', 100)->nullable(); // Vị trí kệ/ô hàng
                $table->timestamps();

                $table->unique(['warehouse_id', 'product_id'], 'uq_mer_wh_inv_warehouse_product');
                $table->index('warehouse_id', 'idx_mer_wh_inv_warehouse');
                $table->index('product_id', 'idx_mer_wh_inv_product');
            });
        }

        // 3. mer_warehouse_transfers: Phiếu điều chuyển kho
        if (! Schema::hasTable('mer_warehouse_transfers')) {
            Schema::create('mer_warehouse_transfers', function (Blueprint $table): void {
                $table->id();
                $table->string('code', 60)->unique();
                $table->unsignedBigInteger('from_warehouse_id');
                $table->unsignedBigInteger('to_warehouse_id');
                $table->string('status', 30)->default('draft'); // draft, in_transit, completed, cancelled
                $table->integer('total_items')->default(0);
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('created_by')->nullable();
                $table->timestamp('shipped_at')->nullable();
                $table->timestamp('received_at')->nullable();
                $table->timestamps();

                $table->index('from_warehouse_id', 'idx_mer_wh_trf_from');
                $table->index('to_warehouse_id', 'idx_mer_wh_trf_to');
                $table->index('status', 'idx_mer_wh_trf_status');
            });
        }

        // 4. mer_warehouse_transfer_items: Chi tiết sản phẩm trong phiếu điều chuyển
        if (! Schema::hasTable('mer_warehouse_transfer_items')) {
            Schema::create('mer_warehouse_transfer_items', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('transfer_id');
                $table->unsignedBigInteger('product_id');
                $table->integer('quantity')->default(1);
                $table->integer('received_quantity')->default(0);
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->index('transfer_id', 'idx_mer_wh_trf_item_transfer');
                $table->index('product_id', 'idx_mer_wh_trf_item_product');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_warehouse_transfer_items');
        Schema::dropIfExists('mer_warehouse_transfers');
        Schema::dropIfExists('mer_warehouse_inventory');
        Schema::dropIfExists('mer_warehouses');
    }
};
