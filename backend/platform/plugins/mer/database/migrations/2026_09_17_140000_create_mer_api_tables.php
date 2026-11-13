<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_api_logs')) {
            Schema::create('mer_api_logs', function (Blueprint $table): void {
                $table->id();
                $table->string('method', 10)->default('GET');
                $table->string('path', 500);
                $table->text('url')->nullable();
                $table->string('ip_address', 45)->nullable();
                $table->integer('status_code')->default(200);
                $table->float('response_time')->default(0);
                $table->mediumText('request_headers')->nullable();
                $table->longText('request_body')->nullable();
                $table->longText('response_body')->nullable();
                $table->string('user_agent', 500)->nullable();
                $table->timestamps();

                $table->index('status_code');
                $table->index('method');
                $table->index('created_at');
            });
        }

        if (! Schema::hasTable('mer_api_keys')) {
            Schema::create('mer_api_keys', function (Blueprint $table): void {
                $table->id();
                $table->string('name', 255);
                $table->string('key', 64)->unique();
                $table->string('secret', 128)->nullable();
                $table->text('permissions')->nullable();
                $table->string('status', 20)->default('active');
                $table->timestamp('last_used_at')->nullable();
                $table->timestamps();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_api_logs');
        Schema::dropIfExists('mer_api_keys');
    }
};
