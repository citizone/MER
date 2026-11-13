<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_scrape_sources') && ! Schema::hasColumn('mer_scrape_sources', 'scrape_interval_minutes')) {
            Schema::table('mer_scrape_sources', function (Blueprint $table): void {
                $table->unsignedInteger('scrape_interval_minutes')->default(60)->after('is_active');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('mer_scrape_sources') && Schema::hasColumn('mer_scrape_sources', 'scrape_interval_minutes')) {
            Schema::table('mer_scrape_sources', function (Blueprint $table): void {
                $table->dropColumn('scrape_interval_minutes');
            });
        }
    }
};
