<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mer_payment_methods', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('slug')->unique();
            $table->string('code')->unique();
            $table->text('description')->nullable();
            $table->string('icon')->nullable();
            $table->boolean('is_default')->default(false);
            $table->boolean('is_enabled')->default(true);
            $table->json('settings')->nullable();
            $table->integer('order')->default(0);
            $table->timestamps();
            
            $table->index(['is_enabled', 'order']);
        });

        Schema::create('mer_payment_transactions', function (Blueprint $table) {
            $table->id();
            $table->string('order_code')->index();
            $table->foreignId('payment_method_id')->constrained('mer_payment_methods')->cascadeOnDelete();
            $table->decimal('amount', 15, 2);
            $table->string('currency', 10)->default('VND');
            $table->string('status', 50)->default('pending');
            $table->string('transaction_id')->nullable()->index();
            $table->json('bank_info')->nullable();
            $table->json('qr_info')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('paid_at')->nullable();
            $table->timestamps();
        });

        Schema::create('mer_payment_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('transaction_id')->nullable()->constrained('mer_payment_transactions')->cascadeOnDelete();
            $table->string('action', 100);
            $table->string('status', 50);
            $table->text('message')->nullable();
            $table->json('request_data')->nullable();
            $table->json('response_data')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->timestamps();
            
            $table->index('transaction_id');
        });

        Schema::create('mer_payment_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key')->unique();
            $table->json('value');
            $table->text('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_payment_logs');
        Schema::dropIfExists('mer_payment_transactions');
        Schema::dropIfExists('mer_payment_settings');
        Schema::dropIfExists('mer_payment_methods');
    }
};
