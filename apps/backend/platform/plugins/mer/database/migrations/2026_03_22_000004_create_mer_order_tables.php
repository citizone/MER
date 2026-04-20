<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // Orders table
        Schema::create('mer_orders', function (Blueprint $table) {
            $table->id();
            $table->string('order_code', 50)->unique();
            $table->foreignId('customer_id')->nullable()->constrained('mer_customers')->nullOnDelete();
            $table->string('customer_name');
            $table->string('customer_phone', 20);
            $table->string('customer_email')->nullable();
            $table->text('shipping_address');
            $table->string('shipping_method', 50)->default('delivery'); // delivery, store_pickup
            $table->string('payment_method', 50);
            $table->enum('payment_status', ['unpaid', 'paid', 'refunded'])->default('unpaid');
            $table->enum('status', ['pending', 'confirmed', 'processing', 'shipping', 'completed', 'canceled'])->default('pending');
            $table->decimal('sub_total', 15, 2)->default(0);
            $table->decimal('shipping_fee', 15, 2)->default(0);
            $table->decimal('discount', 15, 2)->default(0);
            $table->decimal('total', 15, 2)->default(0);
            $table->text('note')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('confirmed_at')->nullable();
            $table->timestamp('completed_at')->nullable();
            $table->timestamp('canceled_at')->nullable();
            $table->timestamps();
            
            $table->index('customer_id');
            $table->index('status');
            $table->index('payment_status');
            $table->index('created_at');
        });

        // Order Items table
        Schema::create('mer_order_items', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->constrained('mer_orders')->cascadeOnDelete();
            $table->foreignId('product_id')->nullable()->constrained('mer_products')->nullOnDelete();
            $table->string('product_name');
            $table->string('product_sku')->nullable();
            $table->integer('qty')->default(1);
            $table->decimal('price', 15, 2);
            $table->decimal('sub_total', 15, 2);
            $table->json('metadata')->nullable();
            $table->timestamps();
            
            $table->index('order_id');
            $table->index('product_id');
        });

        // Order Activity Logs table
        Schema::create('mer_order_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('order_id')->nullable()->constrained('mer_orders')->cascadeOnDelete();
            $table->string('action', 100);
            $table->string('status', 50)->default('info'); // info, success, warning, error
            $table->text('message');
            $table->json('metadata')->nullable();
            $table->string('ip_address', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->foreignId('user_id')->nullable();
            $table->timestamps();
            
            $table->index('order_id');
            $table->index('action');
            $table->index('created_at');
        });

        // Order Settings table
        Schema::create('mer_order_settings', function (Blueprint $table) {
            $table->id();
            $table->string('key', 100)->unique();
            $table->json('value');
            $table->string('description')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_order_logs');
        Schema::dropIfExists('mer_order_items');
        Schema::dropIfExists('mer_orders');
        Schema::dropIfExists('mer_order_settings');
    }
};
