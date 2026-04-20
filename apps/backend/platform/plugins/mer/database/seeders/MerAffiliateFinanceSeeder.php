<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Database\Seeder;
use RuntimeException;

class MerAffiliateFinanceSeeder extends Seeder
{
    public function run(): void
    {
        if (! MerCustomer::query()->exists()) {
            $this->call(MerAffiliateCustomerSeeder::class);
        }

        if (! MerAffiliateLink::query()->exists()) {
            $this->call(MerAffiliateLinkSeeder::class);
        }

        MerAffiliateCommission::query()->delete();
        MerAffiliatePayout::query()->delete();

        MerCustomer::query()->update([
            'commission_pending_balance' => 0,
            'commission_balance' => 0,
            'lifetime_commission_earned' => 0,
            'total_payout_amount' => 0,
        ]);

        MerOrder::query()->update([
            'referral_code' => null,
            'affiliate_referrer_id' => null,
            'affiliate_link_id' => null,
            'commission_status' => 'not_applicable',
            'commission_notes' => null,
            'commission_synced_at' => null,
        ]);

        $customers = MerCustomer::query()
            ->whereIn('referral_code', ['AFFROOT001', 'AFFTEAM002', 'AFFSUB003', 'AFFPEND004', 'AFFREJ005'])
            ->get()
            ->keyBy('referral_code');

        if ($customers->count() < 5) {
            throw new RuntimeException('Affiliate finance seeder requires seeded affiliate customers.');
        }

        $root = $customers->get('AFFROOT001');
        $leader = $customers->get('AFFTEAM002');
        $senior = $customers->get('AFFSUB003');
        $pendingCustomer = $customers->get('AFFPEND004');
        $rejectedCustomer = $customers->get('AFFREJ005');

        $leaderLiveLink = MerAffiliateLink::query()->where('slug', 'tiktok-livestream-march')->first();
        $seniorComboLink = MerAffiliateLink::query()->where('slug', 'combo-care-referral')->first();
        $leaderDefaultLink = MerAffiliateLink::query()->where('short_code', 'AFFTEAM002')->first();

        if (! $leaderLiveLink || ! $seniorComboLink || ! $leaderDefaultLink) {
            throw new RuntimeException('Affiliate finance seeder requires seeded affiliate links.');
        }

        $affiliateService = app(AffiliateService::class);

        $approvedOrderOne = $this->upsertDemoOrder(
            orderCode: 'AFF-DEMO-ORDER-001',
            customer: $pendingCustomer,
            referrer: $leader,
            affiliateLink: $leaderLiveLink,
            subTotal: 4180000,
            shippingFee: 20000,
            discount: 0,
            total: 4200000,
            status: 'completed',
            paymentStatus: 'paid',
            note: 'Seeder demo order with approved two-level commissions.',
            daysAgo: 8
        );

        $approvedOrderTwo = $this->upsertDemoOrder(
            orderCode: 'AFF-DEMO-ORDER-002',
            customer: $rejectedCustomer,
            referrer: $senior,
            affiliateLink: $seniorComboLink,
            subTotal: 3580000,
            shippingFee: 20000,
            discount: 0,
            total: 3600000,
            status: 'completed',
            paymentStatus: 'paid',
            note: 'Seeder demo order with approved three-level commissions.',
            daysAgo: 5
        );

        $canceledOrder = $this->upsertDemoOrder(
            orderCode: 'AFF-DEMO-ORDER-003',
            customer: $senior,
            referrer: $leader,
            affiliateLink: $leaderDefaultLink,
            subTotal: 3180000,
            shippingFee: 20000,
            discount: 0,
            total: 3200000,
            status: 'canceled',
            paymentStatus: 'refunded',
            note: 'Seeder demo order with canceled commissions.',
            daysAgo: 3
        );

        $pendingOrder = $this->upsertDemoOrder(
            orderCode: 'AFF-DEMO-ORDER-004',
            customer: $pendingCustomer,
            referrer: $leader,
            affiliateLink: $leaderDefaultLink,
            subTotal: 2880000,
            shippingFee: 20000,
            discount: 0,
            total: 2900000,
            status: 'shipping',
            paymentStatus: 'paid',
            note: 'Seeder demo order with pending commissions awaiting reconciliation.',
            daysAgo: 1
        );

        foreach ([$approvedOrderOne, $approvedOrderTwo, $canceledOrder, $pendingOrder] as $order) {
            $affiliateService->syncCommissionsForOrder($order);
        }

        $this->approveOrderCommissions($approvedOrderOne, $affiliateService);
        $this->approveOrderCommissions($approvedOrderTwo, $affiliateService);
        $affiliateService->cancelCommissionsForOrder($canceledOrder, 'Seeder demo: order canceled and commissions reverted.');

        $paidPayout = $affiliateService->createPayout($leader->fresh(), [
            'amount' => 150000,
            'payment_method' => 'bank_transfer',
            'note' => 'Seeder demo: paid payout for the team leader.',
        ]);
        $affiliateService->updatePayoutStatus($paidPayout, 'paid', 'Seeder demo: payout was completed.');

        $approvedPayout = $affiliateService->createPayout($root->fresh(), [
            'amount' => 120000,
            'payment_method' => 'bank_transfer',
            'note' => 'Seeder demo: payout approved for the root affiliate.',
        ]);
        $affiliateService->updatePayoutStatus($approvedPayout, 'approved', 'Seeder demo: payout approved and waiting transfer.');

        $affiliateService->createPayout($senior->fresh(), [
            'amount' => 100000,
            'payment_method' => 'bank_transfer',
            'note' => 'Seeder demo: payout request still pending review.',
        ]);

        $this->command?->info('Seeded affiliate demo orders, commissions, and payouts.');
    }

    private function upsertDemoOrder(
        string $orderCode,
        MerCustomer $customer,
        MerCustomer $referrer,
        MerAffiliateLink $affiliateLink,
        float $subTotal,
        float $shippingFee,
        float $discount,
        float $total,
        string $status,
        string $paymentStatus,
        string $note,
        int $daysAgo
    ): MerOrder {
        $createdAt = now()->subDays($daysAgo);
        $confirmedAt = $status === 'pending' ? null : $createdAt->copy()->addHours(2);
        $completedAt = $status === 'completed' ? $createdAt->copy()->addDay() : null;
        $canceledAt = $status === 'canceled' ? $createdAt->copy()->addHours(8) : null;

        $order = MerOrder::query()->firstOrNew([
            'order_code' => $orderCode,
        ]);

        $order->forceFill([
            'customer_id' => $customer->getKey(),
            'customer_name' => $customer->full_name ?: $customer->email,
            'customer_phone' => $customer->phone_number ?: '0900000000',
            'customer_email' => $customer->email,
            'shipping_address' => $customer->address ?: 'Mer affiliate seeded address',
            'shipping_method' => 'delivery',
            'payment_method' => 'Chuyen khoan ngan hang',
            'referral_code' => $affiliateLink->referral_code,
            'affiliate_referrer_id' => $referrer->getKey(),
            'affiliate_link_id' => $affiliateLink->getKey(),
            'payment_status' => $paymentStatus,
            'status' => $status,
            'sub_total' => $subTotal,
            'shipping_fee' => $shippingFee,
            'discount' => $discount,
            'total' => $total,
            'commission_status' => 'pending',
            'commission_notes' => null,
            'note' => $note,
            'metadata' => [
                'seed_source' => 'mer_affiliate_seeder',
                'demo_order' => true,
            ],
            'confirmed_at' => $confirmedAt,
            'completed_at' => $completedAt,
            'canceled_at' => $canceledAt,
            'commission_synced_at' => null,
            'created_at' => $createdAt,
            'updated_at' => $createdAt,
        ])->save();

        return $order->fresh();
    }

    private function approveOrderCommissions(MerOrder $order, AffiliateService $affiliateService): void
    {
        foreach ($order->commissions()->where('status', 'pending')->get() as $commission) {
            $affiliateService->approveCommission($commission);
        }
    }
}
