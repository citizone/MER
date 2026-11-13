<?php

namespace Botble\Mer\Database\Seeders;

use Botble\Mer\Services\MerSeoService;
use Botble\Mer\Services\MerTrackingService;
use Illuminate\Database\Seeder;

class MerSeoTrackingSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // 1. Cấu hình mặc định Tracking Pixels (GA4, GTM, FB Pixel)
        MerTrackingService::updateSettings([
            'enabled' => true,
            'ga4_id' => 'G-MEASUREMENT123',
            'gtm_id' => 'GTM-MERPRO1',
            'fb_pixel_id' => '123456789012345',
            'fb_capi_token' => 'EAA...PLACEHOLDER_TOKEN',
            'fb_capi_test_code' => 'TEST12345',
        ]);

        // 2. Tự động quét và chuẩn hóa UUID, Slug & SEO cho dữ liệu mẫu hiện tại
        MerSeoService::standardizeAll(false);
    }
}
