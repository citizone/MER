<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_scrape_sources')) {
            Schema::create('mer_scrape_sources', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 255);
                $table->string('url', 500);
                $table->string('selector_list', 500)->nullable()->comment('CSS selector for article links on list page');
                $table->string('selector_title', 255)->nullable()->comment('CSS selector for article title');
                $table->string('selector_content', 255)->nullable()->comment('CSS selector for article content');
                $table->string('selector_image', 255)->nullable()->comment('CSS selector for images');
                $table->string('selector_description', 255)->nullable()->comment('CSS selector for description/excerpt');
                $table->unsignedBigInteger('category_id')->nullable()->comment('Default blog category');
                $table->boolean('is_active')->default(true);
                $table->unsignedInteger('scrape_interval_minutes')->default(60);
                $table->unsignedSmallInteger('scrape_interval_hours')->default(1);
                $table->unsignedSmallInteger('max_posts_per_run')->default(10);
                $table->timestamp('last_scraped_at')->nullable();
                $table->timestamps();

                $table->index('is_active');
                $table->index('last_scraped_at');
            });
        }

        if (! Schema::hasTable('mer_scrape_logs')) {
            Schema::create('mer_scrape_logs', function (Blueprint $table): void {
                $table->id();
                $table->unsignedBigInteger('source_id');
                $table->string('url_scraped', 500);
                $table->enum('status', ['success', 'failed', 'skipped'])->default('success');
                $table->unsignedBigInteger('post_id')->nullable();
                $table->text('message')->nullable();
                $table->timestamp('scraped_at')->useCurrent();

                $table->index('source_id');
                $table->index('status');
                $table->index('scraped_at');
                $table->index('post_id');

                $table->foreign('source_id')->references('id')->on('mer_scrape_sources')->onDelete('cascade');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_scrape_logs');
        Schema::dropIfExists('mer_scrape_sources');
    }
};
