<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_carts') && ! Schema::hasColumn('mer_carts', 'coupon_code')) {
            Schema::table('mer_carts', function (Blueprint $table): void {
                $table->string('coupon_code', 32)->nullable()->after('guest_token');
                $table->index('coupon_code');
            });
        }

        if (Schema::hasTable('mer_orders') && ! Schema::hasColumn('mer_orders', 'coupon_code')) {
            Schema::table('mer_orders', function (Blueprint $table): void {
                $table->string('coupon_code', 32)->nullable()->after('payment_method');
                $table->index('coupon_code');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('mer_carts') && Schema::hasColumn('mer_carts', 'coupon_code')) {
            Schema::table('mer_carts', function (Blueprint $table): void {
                $table->dropColumn('coupon_code');
            });
        }

        if (Schema::hasTable('mer_orders') && Schema::hasColumn('mer_orders', 'coupon_code')) {
            Schema::table('mer_orders', function (Blueprint $table): void {
                $table->dropColumn('coupon_code');
            });
        }
    }
};
