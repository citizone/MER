<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerCustomer;
use Illuminate\Database\Seeder;
use RuntimeException;

class MerAffiliateCustomerSeeder extends Seeder
{
    public function run(): void
    {
        if (! MerCustomer::query()->exists()) {
            $this->call(MerCustomerSeeder::class);
        }

        $this->ensureReferralCodes();
        $this->resetAffiliateState();

        $customers = MerCustomer::query()
            ->whereNotIn('role', ['admin', 'super_admin'])
            ->orderBy('id')
            ->take(5)
            ->get()
            ->values();

        if ($customers->count() < 5) {
            throw new RuntimeException('Affiliate seeder requires at least 5 customers.');
        }

        $timestamp = now();

        $root = $customers[0]->fresh();
        $leader = $customers[1]->fresh();
        $senior = $customers[2]->fresh();
        $pendingCustomer = $customers[3]->fresh();
        $rejectedCustomer = $customers[4]->fresh();

        $root->forceFill([
            'status' => 'active',
            'role' => 'affiliate',
            'referral_code' => 'AFFROOT001',
            'affiliate_status' => 'active',
            'affiliate_requested_at' => $timestamp->copy()->subDays(18),
            'affiliate_approved_at' => $timestamp->copy()->subDays(17),
            'affiliate_rejected_at' => null,
            'affiliate_note' => 'Seeder: affiliate leader at the top of the tree.',
            'parent_id' => null,
            'path' => null,
            'bank_name' => 'Techcombank',
            'bank_account_number' => '1111111111',
            'bank_account_holder' => $root->full_name,
        ])->save();

        $leader->forceFill([
            'status' => 'active',
            'role' => 'affiliate',
            'referral_code' => 'AFFTEAM002',
            'affiliate_status' => 'active',
            'affiliate_requested_at' => $timestamp->copy()->subDays(15),
            'affiliate_approved_at' => $timestamp->copy()->subDays(14),
            'affiliate_rejected_at' => null,
            'affiliate_note' => 'Seeder: direct child affiliate of the root leader.',
            'parent_id' => $root->getKey(),
            'path' => $this->buildPath([(int) $root->getKey()]),
            'bank_name' => 'Vietcombank',
            'bank_account_number' => '2222222222',
            'bank_account_holder' => $leader->full_name,
        ])->save();

        $senior->forceFill([
            'status' => 'active',
            'role' => 'affiliate',
            'referral_code' => 'AFFSUB003',
            'affiliate_status' => 'active',
            'affiliate_requested_at' => $timestamp->copy()->subDays(12),
            'affiliate_approved_at' => $timestamp->copy()->subDays(11),
            'affiliate_rejected_at' => null,
            'affiliate_note' => 'Seeder: third affiliate tier in the demo hierarchy.',
            'parent_id' => $leader->getKey(),
            'path' => $this->buildPath([(int) $root->getKey(), (int) $leader->getKey()]),
            'bank_name' => 'MBBank',
            'bank_account_number' => '3333333333',
            'bank_account_holder' => $senior->full_name,
        ])->save();

        $pendingCustomer->forceFill([
            'status' => 'active',
            'role' => 'customer',
            'referral_code' => 'AFFPEND004',
            'affiliate_status' => 'pending',
            'affiliate_requested_at' => $timestamp->copy()->subDays(3),
            'affiliate_approved_at' => null,
            'affiliate_rejected_at' => null,
            'affiliate_note' => 'Seeder: pending affiliate application under the team leader.',
            'parent_id' => $leader->getKey(),
            'path' => $this->buildPath([(int) $root->getKey(), (int) $leader->getKey()]),
            'bank_name' => null,
            'bank_account_number' => null,
            'bank_account_holder' => null,
        ])->save();

        $rejectedCustomer->forceFill([
            'status' => 'active',
            'role' => 'customer',
            'referral_code' => 'AFFREJ005',
            'affiliate_status' => 'rejected',
            'affiliate_requested_at' => $timestamp->copy()->subDays(9),
            'affiliate_approved_at' => null,
            'affiliate_rejected_at' => $timestamp->copy()->subDays(7),
            'affiliate_note' => 'Seeder: rejected affiliate application kept as a buyer in the tree.',
            'parent_id' => $senior->getKey(),
            'path' => $this->buildPath([(int) $root->getKey(), (int) $leader->getKey(), (int) $senior->getKey()]),
            'bank_name' => null,
            'bank_account_number' => null,
            'bank_account_holder' => null,
        ])->save();

        $this->command?->info('Seeded affiliate customer hierarchy and statuses.');
    }

    private function ensureReferralCodes(): void
    {
        foreach (MerCustomer::query()->whereNull('referral_code')->get() as $customer) {
            $customer->forceFill([
                'referral_code' => sprintf('CUS%07d', $customer->getKey()),
            ])->save();
        }
    }

    private function resetAffiliateState(): void
    {
        MerCustomer::query()->whereNotIn('role', ['admin', 'super_admin'])->update([
            'role' => 'customer',
        ]);

        MerCustomer::query()->whereNotIn('role', ['admin', 'super_admin'])->update([
            'affiliate_status' => 'inactive',
            'affiliate_requested_at' => null,
            'affiliate_approved_at' => null,
            'affiliate_rejected_at' => null,
            'affiliate_note' => null,
            'parent_id' => null,
            'path' => null,
            'commission_pending_balance' => 0,
            'commission_balance' => 0,
            'lifetime_commission_earned' => 0,
            'total_payout_amount' => 0,
        ]);
    }

    private function buildPath(array $segments): ?string
    {
        $segments = array_values(array_filter(array_unique($segments)));

        return $segments ? '|' . implode('|', $segments) . '|' : null;
    }
}
