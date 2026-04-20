<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_customers')) {
            return;
        }

        Schema::table('mer_customers', function (Blueprint $table): void {
            if (! Schema::hasColumn('mer_customers', 'commission_minimum_bypass_by_admin')) {
                $table->boolean('commission_minimum_bypass_by_admin')
                    ->default(false)
                    ->after('affiliate_note');
            }

            if (! Schema::hasColumn('mer_customers', 'commission_minimum_bypass_at')) {
                $table->timestamp('commission_minimum_bypass_at')
                    ->nullable()
                    ->after('commission_minimum_bypass_by_admin');
            }

            try {
                $table->index(
                    ['commission_minimum_bypass_by_admin', 'commission_minimum_bypass_at'],
                    'mer_customers_commission_minimum_bypass_idx'
                );
            } catch (Throwable) {
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('mer_customers')) {
            return;
        }

        Schema::table('mer_customers', function (Blueprint $table): void {
            try {
                $table->dropIndex('mer_customers_commission_minimum_bypass_idx');
            } catch (Throwable) {
            }

            if (Schema::hasColumn('mer_customers', 'commission_minimum_bypass_at')) {
                $table->dropColumn('commission_minimum_bypass_at');
            }

            if (Schema::hasColumn('mer_customers', 'commission_minimum_bypass_by_admin')) {
                $table->dropColumn('commission_minimum_bypass_by_admin');
            }
        });
    }
};
