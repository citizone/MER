<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_media_album_items') || ! Schema::hasColumn('mer_media_album_items', 'media_file_id')) {
            return;
        }

        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        Schema::table('mer_media_album_items', function (Blueprint $table): void {
            $table->dropForeign(['media_file_id']);
        });

        DB::statement('ALTER TABLE `mer_media_album_items` MODIFY `media_file_id` BIGINT UNSIGNED NULL');

        Schema::table('mer_media_album_items', function (Blueprint $table): void {
            $table->foreign('media_file_id')->references('id')->on('media_files')->nullOnDelete();
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('mer_media_album_items') || ! Schema::hasColumn('mer_media_album_items', 'media_file_id')) {
            return;
        }

        if (DB::getDriverName() === 'sqlite') {
            return;
        }

        DB::table('mer_media_album_items')->whereNull('media_file_id')->delete();

        Schema::table('mer_media_album_items', function (Blueprint $table): void {
            $table->dropForeign(['media_file_id']);
        });

        DB::statement('ALTER TABLE `mer_media_album_items` MODIFY `media_file_id` BIGINT UNSIGNED NOT NULL');

        Schema::table('mer_media_album_items', function (Blueprint $table): void {
            $table->foreign('media_file_id')->references('id')->on('media_files')->cascadeOnDelete();
        });
    }
};
