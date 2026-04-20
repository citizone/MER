<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mer_products', 'last_price_update_at')) {
            Schema::table('mer_products', function (Blueprint $table): void {
                $table->timestamp('last_price_update_at')->nullable()->after('sale_price');
                $table->index('last_price_update_at', 'mer_products_last_price_update_at_index');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('mer_products', 'last_price_update_at')) {
            Schema::table('mer_products', function (Blueprint $table): void {
                $table->dropIndex('mer_products_last_price_update_at_index');
                $table->dropColumn('last_price_update_at');
            });
        }
    }
};
