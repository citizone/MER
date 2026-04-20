<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class () extends Migration {
    public function up(): void
    {
        $referenceId = DB::table('slugs')
            ->where('prefix', 'product-categories')
            ->where('reference_type', 'Botble\\Ecommerce\\Models\\ProductCategory')
            ->where('key', 'mobile-phone')
            ->value('reference_id');

        if (! $referenceId) {
            $referenceId = DB::table('slugs')
                ->where('prefix', 'product-categories')
                ->where('reference_type', 'Botble\\Ecommerce\\Models\\ProductCategory')
                ->orderBy('id')
                ->value('reference_id');
        }

        if (! $referenceId) {
            return;
        }

        $now = Carbon::now();

        DB::table('slugs')->updateOrInsert(
            [
                'key' => 'samsung',
                'prefix' => 'product-categories',
                'reference_type' => 'Botble\\Ecommerce\\Models\\ProductCategory',
            ],
            [
                'reference_id' => $referenceId,
                'updated_at' => $now,
                'created_at' => DB::raw('COALESCE(created_at, NOW())'),
            ]
        );
    }

    public function down(): void
    {
        // Keep this alias to make API docs examples stable.
    }
};
