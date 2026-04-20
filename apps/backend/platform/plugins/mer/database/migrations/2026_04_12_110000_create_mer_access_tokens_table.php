<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_access_tokens')) {
            return;
        }

        Schema::create('mer_access_tokens', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
            $table->string('name', 100)->default('auth-token');
            $table->string('token', 64)->unique();
            $table->json('abilities')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->text('user_agent')->nullable();
            $table->timestamp('last_used_at')->nullable();
            $table->timestamp('expires_at')->nullable();
            $table->timestamp('revoked_at')->nullable();
            $table->timestamps();

            $table->index(['customer_id', 'created_at'], 'mer_access_tokens_customer_created_idx');
            $table->index(['customer_id', 'revoked_at'], 'mer_access_tokens_customer_revoked_idx');
            $table->index(['expires_at'], 'mer_access_tokens_expires_idx');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_access_tokens');
    }
};
