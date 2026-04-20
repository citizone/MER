<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasColumn('mer_categories', 'image_url')) {
            Schema::table('mer_categories', function (Blueprint $table): void {
                $table->string('image_url')->nullable()->after('slug');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasColumn('mer_categories', 'image_url')) {
            Schema::table('mer_categories', function (Blueprint $table): void {
                $table->dropColumn('image_url');
            });
        }
    }
};
