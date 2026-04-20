<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mer_product_activity_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('product_id')->constrained('mer_products')->cascadeOnDelete();
            $table->string('action', 50);
            $table->text('description')->nullable();
            $table->string('user_type', 50)->nullable();
            $table->unsignedBigInteger('user_id')->nullable();
            $table->timestamps();
            
            $table->index('product_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_product_activity_logs');
    }
};
