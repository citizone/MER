<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('mer_customers')) {
            Schema::table('mer_customers', function (Blueprint $table): void {
                if (! Schema::hasColumn('mer_customers', 'referral_code')) {
                    $table->string('referral_code', 32)->nullable()->unique()->after('role');
                }

                if (! Schema::hasColumn('mer_customers', 'affiliate_status')) {
                    $table->string('affiliate_status', 20)->default('inactive')->after('referral_code');
                }

                if (! Schema::hasColumn('mer_customers', 'affiliate_requested_at')) {
                    $table->timestamp('affiliate_requested_at')->nullable()->after('affiliate_status');
                }

                if (! Schema::hasColumn('mer_customers', 'affiliate_approved_at')) {
                    $table->timestamp('affiliate_approved_at')->nullable()->after('affiliate_requested_at');
                }

                if (! Schema::hasColumn('mer_customers', 'affiliate_rejected_at')) {
                    $table->timestamp('affiliate_rejected_at')->nullable()->after('affiliate_approved_at');
                }

                if (! Schema::hasColumn('mer_customers', 'affiliate_note')) {
                    $table->text('affiliate_note')->nullable()->after('affiliate_rejected_at');
                }

                if (! Schema::hasColumn('mer_customers', 'parent_id')) {
                    $table->foreignId('parent_id')->nullable()->after('affiliate_note')->constrained('mer_customers')->nullOnDelete();
                }

                if (! Schema::hasColumn('mer_customers', 'path')) {
                    $table->string('path', 1024)->nullable()->after('parent_id');
                }

                if (! Schema::hasColumn('mer_customers', 'commission_pending_balance')) {
                    $table->decimal('commission_pending_balance', 15, 2)->default(0)->after('path');
                }

                if (! Schema::hasColumn('mer_customers', 'commission_balance')) {
                    $table->decimal('commission_balance', 15, 2)->default(0)->after('commission_pending_balance');
                }

                if (! Schema::hasColumn('mer_customers', 'lifetime_commission_earned')) {
                    $table->decimal('lifetime_commission_earned', 15, 2)->default(0)->after('commission_balance');
                }

                if (! Schema::hasColumn('mer_customers', 'total_payout_amount')) {
                    $table->decimal('total_payout_amount', 15, 2)->default(0)->after('lifetime_commission_earned');
                }
            });

            DB::table('mer_customers')
                ->whereNull('referral_code')
                ->orderBy('id')
                ->get(['id'])
                ->each(function ($customer): void {
                    do {
                        $code = strtoupper(Str::random(10));
                    } while (DB::table('mer_customers')->where('referral_code', $code)->exists());

                    DB::table('mer_customers')->where('id', $customer->id)->update(['referral_code' => $code]);
                });
        }

        if (! Schema::hasTable('mer_affiliate_links')) {
            Schema::create('mer_affiliate_links', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
                $table->string('name');
                $table->string('referral_code', 32);
                $table->string('slug')->nullable();
                $table->string('short_code', 32)->unique();
                $table->string('destination_url', 500)->nullable();
                $table->string('coupon_code', 50)->nullable();
                $table->boolean('is_active')->default(false);
                $table->unsignedInteger('clicks')->default(0);
                $table->unsignedInteger('conversions')->default(0);
                $table->timestamp('last_clicked_at')->nullable();
                $table->json('metadata')->nullable();
                $table->timestamps();

                $table->index(['customer_id', 'is_active']);
                $table->index('referral_code');
            });
        }

        if (! Schema::hasTable('mer_affiliate_commission_rates')) {
            Schema::create('mer_affiliate_commission_rates', function (Blueprint $table): void {
                $table->id();
                $table->unsignedInteger('level')->unique();
                $table->decimal('percentage', 5, 2)->default(0);
                $table->boolean('is_active')->default(true);
                $table->string('description')->nullable();
                $table->timestamps();
            });

            $defaultRates = array_merge(
                [10, 5, 2, 1, 1, 1, 1, 1, 1, 1, 0.5, 0.5, 0.5, 0.5, 0.5],
                array_fill(0, 20, 0.2)
            );

            foreach ($defaultRates as $index => $percentage) {
                DB::table('mer_affiliate_commission_rates')->insert([
                    'level' => $index + 1,
                    'percentage' => $percentage,
                    'is_active' => true,
                    'description' => 'Default MLM commission rate for level ' . ($index + 1),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }
        }

        if (! Schema::hasTable('mer_affiliate_commissions')) {
            Schema::create('mer_affiliate_commissions', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('order_id')->nullable()->constrained('mer_orders')->nullOnDelete();
                $table->foreignId('buyer_id')->nullable()->constrained('mer_customers')->nullOnDelete();
                $table->foreignId('beneficiary_id')->constrained('mer_customers')->cascadeOnDelete();
                $table->foreignId('affiliate_link_id')->nullable()->constrained('mer_affiliate_links')->nullOnDelete();
                $table->unsignedInteger('level_distance');
                $table->decimal('percentage', 5, 2)->default(0);
                $table->decimal('base_amount', 15, 2)->default(0);
                $table->decimal('commission_amount', 15, 2)->default(0);
                $table->string('status', 20)->default('pending');
                $table->text('notes')->nullable();
                $table->timestamp('approved_at')->nullable();
                $table->timestamp('canceled_at')->nullable();
                $table->timestamps();

                $table->index(['beneficiary_id', 'status']);
                $table->index(['buyer_id', 'level_distance']);
            });
        }

        if (! Schema::hasTable('mer_affiliate_payouts')) {
            Schema::create('mer_affiliate_payouts', function (Blueprint $table): void {
                $table->id();
                $table->foreignId('customer_id')->constrained('mer_customers')->cascadeOnDelete();
                $table->decimal('amount', 15, 2);
                $table->string('payment_method', 50)->default('bank_transfer');
                $table->json('account_snapshot')->nullable();
                $table->string('status', 20)->default('pending');
                $table->text('note')->nullable();
                $table->unsignedBigInteger('reviewed_by')->nullable();
                $table->timestamp('reviewed_at')->nullable();
                $table->timestamp('paid_at')->nullable();
                $table->timestamps();

                $table->index(['customer_id', 'status']);
            });
        }

        if (! Schema::hasTable('mer_affiliate_settings')) {
            Schema::create('mer_affiliate_settings', function (Blueprint $table): void {
                $table->id();
                $table->string('key', 100)->unique();
                $table->json('value');
                $table->string('description')->nullable();
                $table->timestamps();
            });

            DB::table('mer_affiliate_settings')->insert([
                [
                    'key' => 'program',
                    'value' => json_encode([
                        'max_levels' => 35,
                        'minimum_payout_amount' => 200000,
                        'minimum_order_amount_for_commission' => 3000000,
                        'estimated_margin_percentage' => 35,
                        'default_destination_url' => url('/'),
                        'allow_customer_application' => true,
                    ], JSON_UNESCAPED_UNICODE),
                    'description' => 'Core affiliate program settings',
                    'created_at' => now(),
                    'updated_at' => now(),
                ],
            ]);
        }

        if (Schema::hasTable('mer_orders')) {
            Schema::table('mer_orders', function (Blueprint $table): void {
                if (! Schema::hasColumn('mer_orders', 'referral_code')) {
                    $table->string('referral_code', 32)->nullable()->after('payment_method');
                }

                if (! Schema::hasColumn('mer_orders', 'affiliate_referrer_id')) {
                    $table->foreignId('affiliate_referrer_id')->nullable()->after('referral_code')->constrained('mer_customers')->nullOnDelete();
                }

                if (! Schema::hasColumn('mer_orders', 'affiliate_link_id')) {
                    $table->foreignId('affiliate_link_id')->nullable()->after('affiliate_referrer_id')->constrained('mer_affiliate_links')->nullOnDelete();
                }

                if (! Schema::hasColumn('mer_orders', 'commission_status')) {
                    $table->string('commission_status', 20)->default('pending')->after('total');
                }

                if (! Schema::hasColumn('mer_orders', 'commission_notes')) {
                    $table->text('commission_notes')->nullable()->after('commission_status');
                }

                if (! Schema::hasColumn('mer_orders', 'commission_synced_at')) {
                    $table->timestamp('commission_synced_at')->nullable()->after('commission_notes');
                }
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('mer_orders')) {
            Schema::table('mer_orders', function (Blueprint $table): void {
                $columns = [
                    'referral_code',
                    'affiliate_referrer_id',
                    'affiliate_link_id',
                    'commission_status',
                    'commission_notes',
                    'commission_synced_at',
                ];

                foreach (['affiliate_referrer_id', 'affiliate_link_id'] as $foreign) {
                    try {
                        $table->dropConstrainedForeignId($foreign);
                    } catch (Throwable) {
                    }
                }

                foreach ($columns as $column) {
                    if (Schema::hasColumn('mer_orders', $column)) {
                        try {
                            $table->dropColumn($column);
                        } catch (Throwable) {
                        }
                    }
                }
            });
        }

        Schema::dropIfExists('mer_affiliate_payouts');
        Schema::dropIfExists('mer_affiliate_commissions');
        Schema::dropIfExists('mer_affiliate_commission_rates');
        Schema::dropIfExists('mer_affiliate_links');
        Schema::dropIfExists('mer_affiliate_settings');

        if (Schema::hasTable('mer_customers')) {
            Schema::table('mer_customers', function (Blueprint $table): void {
                foreach (['parent_id'] as $foreign) {
                    try {
                        $table->dropConstrainedForeignId($foreign);
                    } catch (Throwable) {
                    }
                }

                foreach ([
                    'referral_code',
                    'affiliate_status',
                    'affiliate_requested_at',
                    'affiliate_approved_at',
                    'affiliate_rejected_at',
                    'affiliate_note',
                    'parent_id',
                    'path',
                    'commission_pending_balance',
                    'commission_balance',
                    'lifetime_commission_earned',
                    'total_payout_amount',
                ] as $column) {
                    if (Schema::hasColumn('mer_customers', $column)) {
                        try {
                            $table->dropColumn($column);
                        } catch (Throwable) {
                        }
                    }
                }
            });
        }
    }
};
