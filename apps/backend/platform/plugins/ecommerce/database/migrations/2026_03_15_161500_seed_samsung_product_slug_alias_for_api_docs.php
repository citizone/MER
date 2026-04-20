<?php

use Carbon\Carbon;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class () extends Migration {
    public function up(): void
    {
        $referenceId = DB::table('slugs')
            ->where('prefix', 'products')
            ->where('reference_type', 'Botble\\Ecommerce\\Models\\Product')
            ->where('key', 'samsung-smart-phone-digital')
            ->value('reference_id');

        if (! $referenceId) {
            $referenceId = DB::table('slugs')
                ->where('prefix', 'products')
                ->where('reference_type', 'Botble\\Ecommerce\\Models\\Product')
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
                'prefix' => 'products',
                'reference_type' => 'Botble\\Ecommerce\\Models\\Product',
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
