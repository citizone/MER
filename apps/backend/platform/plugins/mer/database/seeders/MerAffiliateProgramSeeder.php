<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerAffiliateCommissionRate;
use Botble\Mer\Models\MerAffiliateSetting;
use Illuminate\Database\Seeder;

class MerAffiliateProgramSeeder extends Seeder
{
    public function run(): void
    {
        MerAffiliateSetting::set('program', [
            'max_levels' => 35,
            'minimum_payout_amount' => 100000,
            'minimum_order_amount_for_commission' => 3000000,
            'estimated_margin_percentage' => 35,
            'default_destination_url' => rtrim((string) config('app.url', url('/')), '/'),
            'allow_customer_application' => true,
        ], 'Demo affiliate program settings');

        $activeRates = [
            1 => 12,
            2 => 6,
            3 => 3,
            4 => 1.5,
            5 => 1,
        ];

        foreach (range(6, 35) as $level) {
            $activeRates[$level] = 0.2;
        }

        MerAffiliateCommissionRate::query()->delete();

        $timestamp = now();
        $rows = [];

        foreach (range(1, 35) as $level) {
            $percentage = (float) ($activeRates[$level] ?? 0);

            $rows[] = [
                'level' => $level,
                'percentage' => $percentage,
                'is_active' => $percentage > 0,
                'description' => $percentage > 0
                    ? sprintf('Seeder affiliate commission rate for level %d', $level)
                    : sprintf('Seeder affiliate commission rate disabled for level %d', $level),
                'created_at' => $timestamp,
                'updated_at' => $timestamp,
            ];
        }

        MerAffiliateCommissionRate::query()->insert($rows);

        $this->command?->info('Seeded affiliate program settings and commission rates.');
    }
}
