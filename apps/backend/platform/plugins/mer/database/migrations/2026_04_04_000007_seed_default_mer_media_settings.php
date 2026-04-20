<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('settings')) {
            return;
        }

        $now = now();

        if (! DB::table('settings')->where('key', 'mer_media_convert_to_webp')->exists()) {
            DB::table('settings')->insert([
                'key' => 'mer_media_convert_to_webp',
                'value' => '1',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }

        if (! DB::table('settings')->where('key', 'media_convert_image_to_webp')->exists()) {
            DB::table('settings')->insert([
                'key' => 'media_convert_image_to_webp',
                'value' => '1',
                'created_at' => $now,
                'updated_at' => $now,
            ]);
        }
    }

    public function down(): void
    {
        if (! Schema::hasTable('settings')) {
            return;
        }

        DB::table('settings')->where('key', 'mer_media_convert_to_webp')->delete();
    }
};
