<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_customers') && ! Schema::hasColumn('mer_customers', 'exchange_id')) {
            Schema::table('mer_customers', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
            });
        }

        if (Schema::hasTable('mer_products') && ! Schema::hasColumn('mer_products', 'exchange_id')) {
            Schema::table('mer_products', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->foreignId('exchange_block_id')->nullable()->after('exchange_id')->constrained('mer_exchange_blocks')->nullOnDelete();
                $table->foreignId('exchange_building_id')->nullable()->after('exchange_block_id')->constrained('mer_exchange_buildings')->nullOnDelete();
                $table->string('real_estate_type', 80)->nullable()->after('status');
                $table->decimal('width_m', 12, 2)->nullable()->after('real_estate_type');
                $table->decimal('length_m', 12, 2)->nullable()->after('width_m');
                $table->decimal('height_m', 12, 2)->nullable()->after('length_m');
                $table->decimal('area_m2', 12, 2)->nullable()->after('height_m');
                $table->unsignedInteger('bedrooms')->nullable()->after('area_m2');
                $table->unsignedInteger('bathrooms')->nullable()->after('bedrooms');
                $table->unsignedInteger('dining_rooms')->nullable()->after('bathrooms');
                $table->string('direction', 80)->nullable()->after('dining_rooms');
                $table->json('amenities')->nullable()->after('direction');
                $table->json('real_estate_attributes')->nullable()->after('amenities');

                $table->index(['exchange_id', 'status']);
                $table->index(['exchange_id', 'exchange_block_id', 'exchange_building_id'], 'mer_products_exchange_scope_idx');
            });
        }

        if (Schema::hasTable('mer_orders') && ! Schema::hasColumn('mer_orders', 'exchange_id')) {
            Schema::table('mer_orders', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index(['exchange_id', 'status']);
            });
        }

        if (Schema::hasTable('mer_order_items') && ! Schema::hasColumn('mer_order_items', 'exchange_id')) {
            Schema::table('mer_order_items', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }

        if (Schema::hasTable('mer_order_logs') && ! Schema::hasColumn('mer_order_logs', 'exchange_id')) {
            Schema::table('mer_order_logs', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }

        if (Schema::hasTable('mer_customer_activity_logs') && ! Schema::hasColumn('mer_customer_activity_logs', 'exchange_id')) {
            Schema::table('mer_customer_activity_logs', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }

        if (Schema::hasTable('mer_product_activity_logs') && ! Schema::hasColumn('mer_product_activity_logs', 'exchange_id')) {
            Schema::table('mer_product_activity_logs', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }

        if (Schema::hasTable('mer_payment_transactions') && ! Schema::hasColumn('mer_payment_transactions', 'exchange_id')) {
            Schema::table('mer_payment_transactions', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }

        if (Schema::hasTable('mer_payment_logs') && ! Schema::hasColumn('mer_payment_logs', 'exchange_id')) {
            Schema::table('mer_payment_logs', function (Blueprint $table): void {
                $table->foreignId('exchange_id')->nullable()->after('id')->constrained('mer_exchanges')->nullOnDelete();
                $table->index('exchange_id');
            });
        }
    }

    public function down(): void
    {
        $dropExchangeColumn = function (string $table): void {
            if (! Schema::hasTable($table) || ! Schema::hasColumn($table, 'exchange_id')) {
                return;
            }

            Schema::table($table, function (Blueprint $table): void {
                $table->dropForeign(['exchange_id']);
                $table->dropColumn('exchange_id');
            });
        };

        $dropExchangeColumn('mer_payment_logs');
        $dropExchangeColumn('mer_payment_transactions');
        $dropExchangeColumn('mer_product_activity_logs');
        $dropExchangeColumn('mer_customer_activity_logs');
        $dropExchangeColumn('mer_order_logs');
        $dropExchangeColumn('mer_order_items');
        $dropExchangeColumn('mer_orders');

        if (Schema::hasTable('mer_products')) {
            Schema::table('mer_products', function (Blueprint $table): void {
                if (Schema::hasColumn('mer_products', 'exchange_building_id')) {
                    $table->dropForeign(['exchange_building_id']);
                }
                if (Schema::hasColumn('mer_products', 'exchange_block_id')) {
                    $table->dropForeign(['exchange_block_id']);
                }
                if (Schema::hasColumn('mer_products', 'exchange_id')) {
                    $table->dropForeign(['exchange_id']);
                }
            });

            Schema::table('mer_products', function (Blueprint $table): void {
                foreach ([
                    'exchange_id',
                    'exchange_block_id',
                    'exchange_building_id',
                    'real_estate_type',
                    'width_m',
                    'length_m',
                    'height_m',
                    'area_m2',
                    'bedrooms',
                    'bathrooms',
                    'dining_rooms',
                    'direction',
                    'amenities',
                    'real_estate_attributes',
                ] as $column) {
                    if (Schema::hasColumn('mer_products', $column)) {
                        $table->dropColumn($column);
                    }
                }
            });
        }

        $dropExchangeColumn('mer_customers');
    }
};
