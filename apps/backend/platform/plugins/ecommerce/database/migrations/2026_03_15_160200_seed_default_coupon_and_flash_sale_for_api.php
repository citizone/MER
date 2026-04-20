<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class () extends Migration {
    public function up(): void
    {
        $now = Carbon::now();

        DB::table('ec_discounts')->updateOrInsert(
            ['code' => 'WELCOME10'],
            [
                'title' => 'Welcome 10% Off',
                'code' => 'WELCOME10',
                'start_date' => $now->copy()->subDay(),
                'end_date' => $now->copy()->addYear(),
                'quantity' => 1000,
                'total_used' => 0,
                'value' => 10,
                'type' => 'coupon',
                'can_use_with_promotion' => true,
                'can_use_with_flash_sale' => true,
                'discount_on' => 'per-order',
                'product_quantity' => null,
                'type_option' => 'percentage',
                'target' => 'all-orders',
                'min_order_price' => 0,
                'apply_via_url' => false,
                'display_at_checkout' => true,
                'description' => 'Default coupon for API testing',
                'updated_at' => $now,
                'created_at' => DB::raw('COALESCE(created_at, NOW())'),
            ]
        );

        $activeFlashSaleId = DB::table('ec_flash_sales')
            ->where('status', 'published')
            ->where('end_date', '>=', $now)
            ->value('id');

        if (! $activeFlashSaleId) {
            $flashSaleId = DB::table('ec_flash_sales')->where('name', 'API Flash Sale')->value('id');

            if (! $flashSaleId) {
                $flashSaleId = DB::table('ec_flash_sales')->insertGetId([
                    'name' => 'API Flash Sale',
                    'end_date' => $now->copy()->addDays(30),
                    'status' => 'published',
                    'created_at' => $now,
                    'updated_at' => $now,
                ]);
            } else {
                DB::table('ec_flash_sales')
                    ->where('id', $flashSaleId)
                    ->update([
                        'end_date' => $now->copy()->addDays(30),
                        'status' => 'published',
                        'updated_at' => $now,
                    ]);
            }

            $productIds = DB::table('ec_products')
                ->where('status', 'published')
                ->where('is_variation', 0)
                ->orderBy('id')
                ->limit(5)
                ->pluck('id');

            foreach ($productIds as $productId) {
                $price = DB::table('ec_products')->where('id', $productId)->value('sale_price');
                if (! $price) {
                    $price = DB::table('ec_products')->where('id', $productId)->value('price');
                }

                DB::table('ec_flash_sale_products')->updateOrInsert(
                    [
                        'flash_sale_id' => $flashSaleId,
                        'product_id' => $productId,
                    ],
                    [
                        'price' => $price,
                        'quantity' => 100,
                        'sold' => 0,
                    ]
                );
            }
        }
    }

    public function down(): void
    {
        // Keep seeded data to avoid breaking existing API consumers.
    }
};
