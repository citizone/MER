<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('mer_exchanges', function (Blueprint $table): void {
            $table->id();
            $table->string('name', 150);
            $table->string('slug', 160)->unique();
            $table->string('code', 100)->unique();
            $table->text('description')->nullable();
            $table->string('status', 30)->default('active')->index();
            $table->json('metadata')->nullable();
            $table->timestamps();
        });

        Schema::create('mer_exchange_blocks', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('exchange_id')->constrained('mer_exchanges')->cascadeOnDelete();
            $table->string('name', 150);
            $table->string('code', 100);
            $table->text('description')->nullable();
            $table->string('status', 30)->default('active')->index();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->unique(['exchange_id', 'code']);
            $table->index(['exchange_id', 'status']);
        });

        Schema::create('mer_exchange_buildings', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('exchange_id')->constrained('mer_exchanges')->cascadeOnDelete();
            $table->foreignId('exchange_block_id')->nullable()->constrained('mer_exchange_blocks')->nullOnDelete();
            $table->string('name', 150);
            $table->string('code', 100);
            $table->unsignedInteger('floors')->nullable();
            $table->text('description')->nullable();
            $table->string('status', 30)->default('active')->index();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->unique(['exchange_id', 'code']);
            $table->index(['exchange_id', 'exchange_block_id']);
        });

        Schema::create('mer_exchange_prices', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('exchange_id')->constrained('mer_exchanges')->cascadeOnDelete();
            $table->foreignId('exchange_block_id')->nullable()->constrained('mer_exchange_blocks')->nullOnDelete();
            $table->foreignId('exchange_building_id')->nullable()->constrained('mer_exchange_buildings')->nullOnDelete();
            $table->string('name', 150);
            $table->decimal('price', 15, 2);
            $table->string('currency', 10)->default('VND');
            $table->timestamp('effective_from')->nullable();
            $table->timestamp('effective_to')->nullable();
            $table->string('status', 30)->default('active')->index();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['exchange_id', 'exchange_block_id', 'exchange_building_id'], 'mer_exchange_prices_scope_idx');
        });

        Schema::create('mer_customer_feature_flags', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
            $table->string('feature_key', 160);
            $table->boolean('is_enabled')->default(true);
            $table->unsignedBigInteger('created_by')->nullable();
            $table->unsignedBigInteger('updated_by')->nullable();
            $table->timestamps();

            $table->unique(['customer_id', 'feature_key']);
            $table->index(['feature_key', 'is_enabled']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_customer_feature_flags');
        Schema::dropIfExists('mer_exchange_prices');
        Schema::dropIfExists('mer_exchange_buildings');
        Schema::dropIfExists('mer_exchange_blocks');
        Schema::dropIfExists('mer_exchanges');
    }
};
