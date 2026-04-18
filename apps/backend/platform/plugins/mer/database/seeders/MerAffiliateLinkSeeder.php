<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Database\Seeder;
use RuntimeException;

class MerAffiliateLinkSeeder extends Seeder
{
    public function run(): void
    {
        if (! MerCustomer::query()->exists()) {
            $this->call(MerAffiliateCustomerSeeder::class);
        }

        $customers = MerCustomer::query()->whereNotNull('referral_code')->orderBy('id')->get();

        if ($customers->count() < 5) {
            throw new RuntimeException('Affiliate link seeder requires seeded affiliate customers.');
        }

        MerAffiliateLink::query()->delete();

        $affiliateService = app(AffiliateService::class);
        $baseUrl = rtrim((string) config('app.url', url('/')), '/');

        foreach ($customers as $customer) {
            $affiliateService->createDefaultLink($customer);
        }

        $activeAffiliates = MerCustomer::query()
            ->where('affiliate_status', 'active')
            ->where('role', 'affiliate')
            ->orderBy('id')
            ->take(3)
            ->get()
            ->values();

        if ($activeAffiliates->count() < 3) {
            throw new RuntimeException('Affiliate link seeder requires 3 active affiliates.');
        }

        $root = $activeAffiliates[0];
        $leader = $activeAffiliates[1];
        $senior = $activeAffiliates[2];

        $links = [
            [
                'customer' => $root,
                'attributes' => [
                    'name' => 'Herbal Detox Landing',
                    'slug' => 'herbal-detox-landing',
                    'destination_url' => $baseUrl . '/landing/herbal-detox',
                    'coupon_code' => 'ROOT12',
                    'metadata' => [
                        'campaign' => 'herbal-detox',
                        'channel' => 'facebook_ads',
                    ],
                ],
                'clicks' => 148,
                'conversions' => 21,
                'last_clicked_at' => now()->subHours(10),
            ],
            [
                'customer' => $root,
                'attributes' => [
                    'name' => 'Collagen Blog Review',
                    'slug' => 'collagen-blog-review',
                    'destination_url' => $baseUrl . '/blog/collagen-review',
                    'coupon_code' => 'ROOTBLOG',
                    'metadata' => [
                        'campaign' => 'blog_review',
                        'channel' => 'seo',
                    ],
                ],
                'clicks' => 73,
                'conversions' => 11,
                'last_clicked_at' => now()->subDay(),
            ],
            [
                'customer' => $leader,
                'attributes' => [
                    'name' => 'TikTok Livestream March',
                    'slug' => 'tiktok-livestream-march',
                    'destination_url' => $baseUrl . '/campaign/tiktok-live',
                    'coupon_code' => 'LIVE8',
                    'metadata' => [
                        'campaign' => 'livestream_march',
                        'channel' => 'tiktok',
                    ],
                ],
                'clicks' => 214,
                'conversions' => 35,
                'last_clicked_at' => now()->subHours(4),
            ],
            [
                'customer' => $senior,
                'attributes' => [
                    'name' => 'Combo Care Referral',
                    'slug' => 'combo-care-referral',
                    'destination_url' => $baseUrl . '/combo/care-starter',
                    'coupon_code' => 'CARE5',
                    'metadata' => [
                        'campaign' => 'starter_combo',
                        'channel' => 'zalo',
                    ],
                ],
                'clicks' => 86,
                'conversions' => 13,
                'last_clicked_at' => now()->subHours(16),
            ],
        ];

        foreach ($links as $payload) {
            $link = $affiliateService->createLink($payload['customer'], $payload['attributes']);

            $link->forceFill([
                'clicks' => $payload['clicks'],
                'conversions' => $payload['conversions'],
                'last_clicked_at' => $payload['last_clicked_at'],
            ])->save();
        }

        $this->command?->info('Seeded affiliate links and campaign traffic stats.');
    }
}
