<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('mer_products', function (Blueprint $table): void {
            if (! Schema::hasColumn('mer_products', 'image_media_file_id')) {
                $table
                    ->foreignId('image_media_file_id')
                    ->nullable()
                    ->after('image')
                    ->constrained('media_files')
                    ->nullOnDelete();
            }
        });
    }

    public function down(): void
    {
        Schema::table('mer_products', function (Blueprint $table): void {
            if (Schema::hasColumn('mer_products', 'image_media_file_id')) {
                $table->dropConstrainedForeignId('image_media_file_id');
            }
        });
    }
};
