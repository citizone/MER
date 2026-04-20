<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration {
    public function up(): void
    {
        if (Schema::hasTable('mer_discounts')) {
            return;
        }

        Schema::create('mer_discounts', function (Blueprint $table): void {
            $table->id();
            $table->string('title', 120);
            $table->string('code', 40)->nullable()->unique();
            $table->string('type', 30)->default('coupon');
            $table->decimal('value', 15, 2)->default(0);
            $table->integer('quantity')->nullable();
            $table->integer('total_used')->default(0);
            $table->timestamp('start_date')->nullable();
            $table->timestamp('end_date')->nullable();
            $table->boolean('can_use_with_promotion')->default(false);
            $table->boolean('can_use_with_flash_sale')->default(false);
            $table->string('type_option', 100)->nullable();
            $table->string('target', 100)->nullable();
            $table->decimal('min_order_price', 15, 2)->nullable();
            $table->string('discount_on', 30)->nullable();
            $table->integer('product_quantity')->nullable();
            $table->boolean('apply_via_url')->default(false);
            $table->boolean('display_at_checkout')->default(false);
            $table->text('description')->nullable();
            $table->timestamps();
            $table->softDeletes();

            $table->index(['display_at_checkout', 'start_date', 'end_date'], 'mer_discounts_checkout_window_idx');
            $table->index(['type', 'target'], 'mer_discounts_type_target_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_discounts');
    }
};
