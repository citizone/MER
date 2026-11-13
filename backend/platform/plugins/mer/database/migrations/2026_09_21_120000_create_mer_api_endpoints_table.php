<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_api_endpoints')) {
            Schema::create('mer_api_endpoints', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 255);
                $table->string('group', 100)->default('general');
                $table->string('method', 10)->default('GET');
                $table->string('path', 255);
                $table->text('description')->nullable();
                $table->string('permission', 50)->default('read');
                $table->text('parameters')->nullable();
                $table->longText('response_sample')->nullable();
                $table->boolean('is_active')->default(true);
                $table->integer('rate_limit')->default(60);
                $table->timestamps();

                $table->index('group');
                $table->index('method');
                $table->index('is_active');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_api_endpoints');
    }
};
