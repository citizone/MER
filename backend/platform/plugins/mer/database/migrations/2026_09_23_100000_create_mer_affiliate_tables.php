<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class () extends Migration
{
    public function up(): void
    {
        // 1. mer_affiliate_settings: Bảng cấu hình chung & bật/tắt module
        if (! Schema::hasTable('mer_affiliate_settings')) {
            Schema::create('mer_affiliate_settings', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->string('key', 100);
                $table->longText('value')->nullable();
                $table->string('description', 255)->nullable();
                $table->boolean('is_active')->default(true);
                $table->timestamps();

                $table->unique(['tenant_id', 'key'], 'uq_affiliate_setting_tenant_key');
            });
        }

        // 2. mer_affiliate_commission_rates_v2: Bảng tỷ lệ & điều kiện hoa hồng V2 (tất cả có thể bật/tắt, sửa)
        if (! Schema::hasTable('mer_affiliate_commission_rates_v2')) {
            Schema::create('mer_affiliate_commission_rates_v2', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->string('commission_type', 60)->default('personal_sales');
                $table->integer('level')->nullable();
                $table->decimal('unlock_sales', 15, 2)->nullable();
                $table->decimal('maintain_sales', 15, 2)->nullable();
                $table->decimal('threshold_sales', 15, 2)->nullable();
                $table->decimal('percentage', 5, 2)->default(0.00);
                $table->boolean('is_active')->default(true);
                $table->text('description')->nullable();
                $table->timestamps();

                $table->index(['tenant_id', 'commission_type'], 'idx_mer_affiliate_rates_v2_tenant_type');
                $table->index('level', 'idx_mer_affiliate_rates_v2_level');
            });
        }

        // 3. mer_affiliate_commission_rates: Bảng tỷ lệ hoa hồng V1 theo cấp bậc
        if (! Schema::hasTable('mer_affiliate_commission_rates')) {
            Schema::create('mer_affiliate_commission_rates', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->unsignedInteger('level');
                $table->decimal('percentage', 5, 2)->default(0.00);
                $table->boolean('is_active')->default(true);
                $table->string('description', 191)->nullable();
                $table->timestamps();

                $table->unique(['tenant_id', 'level'], 'uq_mer_affiliate_rates_tenant_level');
            });
        }

        // 4. mer_affiliate_badge_rules: Bảng huy hiệu & kho di động
        if (! Schema::hasTable('mer_affiliate_badge_rules')) {
            Schema::create('mer_affiliate_badge_rules', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->string('code', 64);
                $table->string('title', 191);
                $table->text('description')->nullable();
                $table->string('metric', 50)->default('paid_commission');
                $table->decimal('threshold', 15, 2)->default(0.00);
                $table->integer('priority')->default(0);
                $table->boolean('is_active')->default(true);
                $table->string('badge_color', 32)->nullable();
                $table->string('badge_icon', 64)->nullable();
                $table->timestamps();

                $table->unique(['tenant_id', 'code'], 'uq_mer_affiliate_badge_rules_tenant_code');
                $table->index(['tenant_id', 'priority', 'threshold'], 'idx_mer_affiliate_badge_priority');
            });
        }

        // 5. mer_affiliate_commissions: Lưu trữ hoa hồng phát sinh
        if (! Schema::hasTable('mer_affiliate_commissions')) {
            Schema::create('mer_affiliate_commissions', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->unsignedBigInteger('order_id')->nullable();
                $table->unsignedBigInteger('buyer_id')->nullable();
                $table->unsignedBigInteger('beneficiary_id');
                $table->unsignedBigInteger('affiliate_link_id')->nullable();
                $table->integer('level_distance')->default(1);
                $table->string('commission_type', 60);
                $table->decimal('percentage', 5, 2)->default(0.00);
                $table->decimal('base_amount', 15, 2)->default(0.00);
                $table->decimal('commission_amount', 15, 2)->default(0.00);
                $table->string('status', 30)->default('pending');
                $table->text('notes')->nullable();
                $table->timestamps();

                $table->index(['tenant_id', 'beneficiary_id'], 'idx_commissions_tenant_beneficiary');
                $table->index(['order_id', 'beneficiary_id'], 'idx_commissions_order_beneficiary');
                $table->index(['commission_type', 'status'], 'idx_commissions_type_status');
            });
        }

        // 6. mer_affiliate_wallet_ledger: Sổ cái ví biến động số dư hoa hồng
        if (! Schema::hasTable('mer_affiliate_wallet_ledger')) {
            Schema::create('mer_affiliate_wallet_ledger', function (Blueprint $table): void {
                $table->id();
                $table->integer('tenant_id')->default(1);
                $table->unsignedBigInteger('customer_id');
                $table->unsignedBigInteger('order_id')->nullable();
                $table->unsignedBigInteger('payout_id')->nullable();
                $table->unsignedBigInteger('commission_id')->nullable();
                $table->string('direction', 20)->default('credit');
                $table->string('entry_type', 50)->default('commission');
                $table->decimal('amount', 15, 2)->default(0.00);
                $table->decimal('balance_before', 15, 2)->default(0.00);
                $table->decimal('balance_after', 15, 2)->default(0.00);
                $table->string('status', 30)->default('posted');
                $table->text('note')->nullable();
                $table->timestamps();

                $table->index(['tenant_id', 'customer_id'], 'idx_ledger_tenant_customer');
            });
        }

        // Tự động seed dữ liệu mặc định vào database nếu bảng đang rỗng
        $this->seedDefaults();
    }

    protected function seedDefaults(): void
    {
        $now = now();

        // 1. Seed mer_affiliate_settings
        $defaultSettings = [
            ['key' => 'affiliate_enabled', 'value' => '1', 'description' => 'Bật/tắt toàn bộ hệ thống tính hoa hồng affiliate', 'is_active' => true],
            ['key' => 'affiliate_calculation_method', 'value' => '2', 'description' => 'Phương thức tính hoa hồng: 1 = V1 Flat, 2 = V2 Nâng cao', 'is_active' => true],
            ['key' => 'affiliate_completed_statuses', 'value' => 'completed', 'description' => 'Trạng thái đơn hàng hợp lệ để tính doanh số (phân cách bằng dấu phẩy)', 'is_active' => true],
            ['key' => 'affiliate_v2_total_budget_percentage', 'value' => '45', 'description' => 'Hạn mức ngân sách tối đa (% giá trị đơn hàng) cho hoa hồng V2', 'is_active' => true],
            ['key' => 'affiliate_default_v1_percentage', 'value' => '5', 'description' => 'Tỷ lệ % hoa hồng trực tiếp mặc định cho V1', 'is_active' => true],
            ['key' => 'affiliate_mobile_warehouse_min_discount', 'value' => '3', 'description' => 'Chiết khấu tối thiểu (%) cho kho di động', 'is_active' => true],
            ['key' => 'affiliate_timezone', 'value' => 'Asia/Ho_Chi_Minh', 'description' => 'Múi giờ tính toán chu kỳ tháng (mặc định UTC+7)', 'is_active' => true],
        ];

        foreach ($defaultSettings as $setting) {
            DB::table('mer_affiliate_settings')->updateOrInsert(
                ['tenant_id' => 1, 'key' => $setting['key']],
                [
                    'value'       => $setting['value'],
                    'description' => $setting['description'],
                    'is_active'   => $setting['is_active'],
                    'created_at'  => $now,
                    'updated_at'  => $now,
                ]
            );
        }

        // 2. Seed mer_affiliate_commission_rates_v2
        if (DB::table('mer_affiliate_commission_rates_v2')->count() === 0) {
            $ratesV2 = [
                // Doanh số cá nhân (level 1-5)
                ['commission_type' => 'personal_sales', 'level' => 1, 'unlock_sales' => 3000000,  'maintain_sales' => 500000,   'threshold_sales' => 1000000,  'percentage' => 10.00, 'description' => 'Hoa hồng cá nhân cấp 1'],
                ['commission_type' => 'personal_sales', 'level' => 2, 'unlock_sales' => 6000000,  'maintain_sales' => 1000000,  'threshold_sales' => 2000000,  'percentage' => 15.00, 'description' => 'Hoa hồng cá nhân cấp 2'],
                ['commission_type' => 'personal_sales', 'level' => 3, 'unlock_sales' => 20000000, 'maintain_sales' => 5000000,  'threshold_sales' => 10000000, 'percentage' => 25.00, 'description' => 'Hoa hồng cá nhân cấp 3'],
                ['commission_type' => 'personal_sales', 'level' => 4, 'unlock_sales' => 40000000, 'maintain_sales' => 20000000, 'threshold_sales' => 40000000, 'percentage' => 30.00, 'description' => 'Hoa hồng cá nhân cấp 4'],
                ['commission_type' => 'personal_sales', 'level' => 5, 'unlock_sales' => 60000000, 'maintain_sales' => 30000000, 'threshold_sales' => 60000000, 'percentage' => 35.00, 'description' => 'Hoa hồng cá nhân cấp 5'],

                // Thưởng giám đốc giới thiệu (cấp 3-5)
                ['commission_type' => 'referral_director', 'level' => 3, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 4.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 3'],
                ['commission_type' => 'referral_director', 'level' => 4, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 5.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 4'],
                ['commission_type' => 'referral_director', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 6.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 5'],

                // Doanh số nhóm
                ['commission_type' => 'group_sales', 'level' => null, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 60000000, 'percentage' => 4.00, 'description' => 'Hoa hồng doanh số nhóm hệ thống'],

                // Quỹ toàn cầu (thủ lĩnh cấp 5)
                ['commission_type' => 'global_pool', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 3.00, 'description' => 'Quỹ đồng chia toàn cầu cấp 5'],

                // Thưởng xuất sắc tháng (excellence bonus)
                ['commission_type' => 'excellence_bonus', 'level' => 1, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 1000000,  'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 1'],
                ['commission_type' => 'excellence_bonus', 'level' => 2, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 2000000,  'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 2'],
                ['commission_type' => 'excellence_bonus', 'level' => 3, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 10000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 3'],
                ['commission_type' => 'excellence_bonus', 'level' => 4, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 40000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 4'],
                ['commission_type' => 'excellence_bonus', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 60000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 5'],
            ];

            foreach ($ratesV2 as $row) {
                DB::table('mer_affiliate_commission_rates_v2')->insert(array_merge($row, [
                    'tenant_id'  => 1,
                    'is_active'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }

        // 3. Seed mer_affiliate_commission_rates (V1)
        if (DB::table('mer_affiliate_commission_rates')->count() === 0) {
            $ratesV1 = [
                ['level' => 1, 'percentage' => 10.00, 'description' => 'Cấp F1'],
                ['level' => 2, 'percentage' => 5.00,  'description' => 'Cấp F2'],
                ['level' => 3, 'percentage' => 3.00,  'description' => 'Cấp F3'],
                ['level' => 4, 'percentage' => 2.00,  'description' => 'Cấp F4'],
                ['level' => 5, 'percentage' => 1.00,  'description' => 'Cấp F5'],
            ];

            foreach ($ratesV1 as $row) {
                DB::table('mer_affiliate_commission_rates')->insert(array_merge($row, [
                    'tenant_id'  => 1,
                    'is_active'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }

        // 4. Seed mer_affiliate_badge_rules
        if (DB::table('mer_affiliate_badge_rules')->count() === 0) {
            $badges = [
                ['code' => 'bronze',   'title' => 'Đồng',       'metric' => 'paid_commission', 'threshold' => 1000000,  'priority' => 1, 'badge_color' => '#cd7f32', 'badge_icon' => 'ti ti-medal'],
                ['code' => 'silver',   'title' => 'Bạc',        'metric' => 'paid_commission', 'threshold' => 5000000,  'priority' => 2, 'badge_color' => '#c0c0c0', 'badge_icon' => 'ti ti-medal-2'],
                ['code' => 'gold',     'title' => 'Vàng',       'metric' => 'paid_commission', 'threshold' => 20000000, 'priority' => 3, 'badge_color' => '#ffd700', 'badge_icon' => 'ti ti-crown'],
                ['code' => 'diamond',  'title' => 'Kim Cương',  'metric' => 'paid_commission', 'threshold' => 50000000, 'priority' => 4, 'badge_color' => '#b9f2ff', 'badge_icon' => 'ti ti-diamond'],
                ['code' => 'warehouse','title' => 'Kho Di Động','metric' => 'lifetime_order',  'threshold' => 30000000, 'priority' => 5, 'badge_color' => '#28a745', 'badge_icon' => 'ti ti-building-warehouse'],
            ];

            foreach ($badges as $badge) {
                DB::table('mer_affiliate_badge_rules')->insert(array_merge($badge, [
                    'tenant_id'  => 1,
                    'is_active'  => true,
                    'created_at' => $now,
                    'updated_at' => $now,
                ]));
            }
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('mer_affiliate_wallet_ledger');
        Schema::dropIfExists('mer_affiliate_commissions');
        Schema::dropIfExists('mer_affiliate_badge_rules');
        Schema::dropIfExists('mer_affiliate_commission_rates');
        Schema::dropIfExists('mer_affiliate_commission_rates_v2');
        Schema::dropIfExists('mer_affiliate_settings');
    }
};
