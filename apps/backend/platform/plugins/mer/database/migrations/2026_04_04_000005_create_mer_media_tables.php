<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mer_media_albums', function (Blueprint $table): void {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->text('description')->nullable();
            $table->foreignId('media_folder_id')->nullable()->constrained('media_folders')->nullOnDelete();
            $table->string('entity_type', 120)->nullable()->index();
            $table->unsignedBigInteger('entity_id')->nullable()->index();
            $table->unsignedBigInteger('created_by')->nullable()->index();
            $table->timestamps();
        });

        Schema::create('mer_media_album_items', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('album_id')->constrained('mer_media_albums')->cascadeOnDelete();
            $table->foreignId('media_file_id')->nullable()->constrained('media_files')->nullOnDelete();
            $table->string('path')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->unique(['album_id', 'media_file_id'], 'mer_media_album_items_unique');
            $table->index(['album_id', 'position'], 'mer_media_album_items_position_idx');
        });

        Schema::create('mer_media_usages', function (Blueprint $table): void {
            $table->id();
            $table->string('entity_type', 120)->index();
            $table->unsignedBigInteger('entity_id')->index();
            $table->string('usage_type', 60)->index();
            $table->foreignId('media_file_id')->nullable()->constrained('media_files')->nullOnDelete();
            $table->string('path')->nullable();
            $table->unsignedInteger('position')->default(0);
            $table->unsignedBigInteger('created_by')->nullable()->index();
            $table->timestamps();

            $table->index(
                ['entity_type', 'entity_id', 'usage_type', 'position'],
                'mer_media_usage_lookup_idx'
            );
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_media_usages');
        Schema::dropIfExists('mer_media_album_items');
        Schema::dropIfExists('mer_media_albums');
    }
};
