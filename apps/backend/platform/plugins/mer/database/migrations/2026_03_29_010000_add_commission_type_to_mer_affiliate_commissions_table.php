<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('mer_affiliate_commissions')) {
            return;
        }

        Schema::table('mer_affiliate_commissions', function (Blueprint $table): void {
            if (! Schema::hasColumn('mer_affiliate_commissions', 'commission_type')) {
                $table->string('commission_type', 20)
                    ->default('indirect')
                    ->after('level_distance');

                $table->index(['commission_type', 'status'], 'mer_aff_commission_type_status_idx');
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('mer_affiliate_commissions')) {
            return;
        }

        Schema::table('mer_affiliate_commissions', function (Blueprint $table): void {
            if (Schema::hasColumn('mer_affiliate_commissions', 'commission_type')) {
                $table->dropIndex('mer_aff_commission_type_status_idx');
                $table->dropColumn('commission_type');
            }
        });
    }
};
