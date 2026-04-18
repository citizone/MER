<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_frontend_pages')) {
            return;
        }

        Schema::create('mer_frontend_pages', function (Blueprint $table): void {
            $table->id();
            $table->string('page_key', 100)->unique();
            $table->string('group_key', 50)->index();
            $table->string('name');
            $table->string('route_path', 255)->nullable();
            $table->string('status', 20)->default('published')->index();
            $table->unsignedInteger('sort_order')->default(0)->index();
            $table->string('preview_image', 255)->nullable();
            $table->json('config')->nullable();
            $table->json('meta')->nullable();
            $table->text('notes')->nullable();
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_frontend_pages');
    }
};
