<?php

namespace Botble\Mer\Services;

use Botble\Setting\Supports\SettingStore;
use Exception;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class MerTrackingService
{
    /**
     * Lấy toàn bộ cấu hình mã đo lường chuyển đổi (Tracking Pixels)
     */
    public static function getSettings(): array
    {
        $ga4Id = setting('mer_tracking_ga4_id', setting('google_analytics', setting('google_tag_manager_id', 'G-SS0HEQPR5S')));
        $gtmId = setting('mer_tracking_gtm_id', setting('gtm_container_id', ''));
        $fbPixelId = setting('mer_tracking_fb_pixel_id', '');
        $fbCapiToken = setting('mer_tracking_fb_capi_token', '');
        $fbCapiTestCode = setting('mer_tracking_fb_capi_test_code', '');
        $enabled = (bool) setting('mer_tracking_enabled', true);

        return [
            'enabled' => $enabled,
            'ga4_id' => $ga4Id,
            'gtm_id' => $gtmId,
            'fb_pixel_id' => $fbPixelId,
            'fb_capi_token' => $fbCapiToken,
            'fb_capi_test_code' => $fbCapiTestCode,
            'fb_capi_enabled' => ! empty($fbPixelId) && ! empty($fbCapiToken),
        ];
    }

    /**
     * Lấy cấu hình công khai phục vụ Frontend Vue / Nuxt / Mobile App
     */
    public static function getPublicSettings(): array
    {
        $all = self::getSettings();

        return [
            'enabled' => $all['enabled'],
            'ga4_id' => $all['ga4_id'],
            'gtm_id' => $all['gtm_id'],
            'fb_pixel_id' => $all['fb_pixel_id'],
            'capi_supported' => $all['fb_capi_enabled'],
        ];
    }

    /**
     * Cập nhật cấu hình Tracking Pixels
     */
    public static function updateSettings(array $input): void
    {
        $settings = app(SettingStore::class);

        if (Arr::has($input, 'ga4_id')) {
            $settings->set('mer_tracking_ga4_id', trim((string) $input['ga4_id']));
        }
        if (Arr::has($input, 'gtm_id')) {
            $settings->set('mer_tracking_gtm_id', trim((string) $input['gtm_id']));
        }
        if (Arr::has($input, 'fb_pixel_id')) {
            $settings->set('mer_tracking_fb_pixel_id', trim((string) $input['fb_pixel_id']));
        }
        if (Arr::has($input, 'fb_capi_token')) {
            $settings->set('mer_tracking_fb_capi_token', trim((string) $input['fb_capi_token']));
        }
        if (Arr::has($input, 'fb_capi_test_code')) {
            $settings->set('mer_tracking_fb_capi_test_code', trim((string) $input['fb_capi_test_code']));
        }
        if (Arr::has($input, 'enabled')) {
            $settings->set('mer_tracking_enabled', (bool) $input['enabled']);
        }

        $settings->save();
    }

    /**
     * Sinh HTML mã đo lường chèn vào thẻ <head>
     */
    public static function renderHeadScripts(): string
    {
        $config = self::getSettings();
        if (! $config['enabled']) {
            return '';
        }

        $html = [];

        // 1. Google Tag Manager Head Script
        if (! empty($config['gtm_id'])) {
            $gtmId = e($config['gtm_id']);
            $html[] = <<<HTML
<!-- Google Tag Manager (GTM) -->
<script>(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','{$gtmId}');</script>
<!-- End Google Tag Manager -->
HTML;
        }

        // 2. Google Analytics 4 (GA4) Script
        if (! empty($config['ga4_id'])) {
            $ga4Id = e($config['ga4_id']);
            $html[] = <<<HTML
<!-- Google Analytics 4 (GA4) -->
<script async src="https://www.googletagmanager.com/gtag/js?id={$ga4Id}"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', '{$ga4Id}');
</script>
<!-- End Google Analytics 4 -->
HTML;
        }

        // 3. Facebook Pixel Base Script
        if (! empty($config['fb_pixel_id'])) {
            $pixelId = e($config['fb_pixel_id']);
            $html[] = <<<HTML
<!-- Meta Facebook Pixel Code -->
<script>
!function(f,b,e,v,n,t,s)
{if(f.fbq)return;n=f.fbq=function(){n.callMethod?
n.callMethod.apply(n,arguments):n.queue.push(arguments)};
if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
n.queue=[];t=b.createElement(e);t.async=!0;
t.src=v;s=b.getElementsByTagName(e)[0];
s.parentNode.insertBefore(t,s)}(window, document,'script',
'https://connect.facebook.net/en_US/fbevents.js');
fbq('init', '{$pixelId}');
fbq('track', 'PageView');
</script>
<!-- End Meta Facebook Pixel Code -->
HTML;
        }

        return implode("\n", $html);
    }

    /**
     * Sinh HTML mã đo lường chèn vào đầu thẻ <body> (NoScript Fallback)
     */
    public static function renderBodyScripts(): string
    {
        $config = self::getSettings();
        if (! $config['enabled']) {
            return '';
        }

        $html = [];

        // GTM Noscript
        if (! empty($config['gtm_id'])) {
            $gtmId = e($config['gtm_id']);
            $html[] = <<<HTML
<!-- Google Tag Manager (noscript) -->
<noscript><iframe src="https://www.googletagmanager.com/ns.html?id={$gtmId}"
height="0" width="0" style="display:none;visibility:hidden"></iframe></noscript>
<!-- End Google Tag Manager (noscript) -->
HTML;
        }

        // Facebook Pixel Noscript
        if (! empty($config['fb_pixel_id'])) {
            $pixelId = e($config['fb_pixel_id']);
            $html[] = <<<HTML
<!-- Meta Facebook Pixel (noscript) -->
<noscript><img height="1" width="1" style="display:none"
src="https://www.facebook.com/tr?id={$pixelId}&ev=PageView&noscript=1"
/></noscript>
<!-- End Meta Facebook Pixel (noscript) -->
HTML;
        }

        return implode("\n", $html);
    }

    /**
     * Lấy thống kê lượng truy cập (Tracking giống Google Analytics) cho Dashboard Admin
     * Ưu tiên Google Analytics 4 (plugin Analytics) nếu đã cấu hình Property ID.
     */
    public static function getVisitorStats(int $days = 30): array
    {
        $empty = [
            'configured' => false,
            'totals' => ['sessions' => 0, 'total_users' => 0, 'pageviews' => 0, 'bounce_rate' => 0.0],
            'timeline' => [],
            'countries' => [],
            'top_pages' => [],
            'referrers' => [],
            'browsers' => [],
        ];

        try {
            if (! class_exists(\Botble\Analytics\Facades\Analytics::class) || ! setting('analytics_property_id')) {
                return $empty;
            }

            $period = \Botble\Analytics\Period::days($days);

            $totals = \Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                ['sessions', 'totalUsers', 'screenPageViews', 'bounceRate']
            )->first() ?: [];

            $timeline = [];
            foreach (\Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                ['totalUsers', 'screenPageViews', 'sessions'],
                'date'
            )->toArray() as $row) {
                $item = array_values($row);
                $timeline[] = [
                    'date' => (string) ($item[0] ?? ''),
                    'visitors' => (int) ($item[1] ?? 0),
                    'pageviews' => (int) ($item[2] ?? 0),
                    'sessions' => (int) ($item[3] ?? 0),
                ];
            }

            $mapDim = function (string $dimension, string $metric = 'sessions'): array {
                $out = [];
                foreach (\Botble\Analytics\Facades\Analytics::performQuery(
                    \Botble\Analytics\Period::days((int) setting('mer_tracking_overview_days', 30)),
                    $metric,
                    $dimension
                )->toArray() as $row) {
                    $item = array_values($row);
                    $out[] = ['label' => (string) ($item[0] ?: '(direct)'), 'value' => (int) ($item[1] ?? 0)];
                }
                usort($out, fn ($a, $b) => $b['value'] <=> $a['value']);
                return array_slice($out, 0, 10);
            };

            $topPages = [];
            foreach (\Botble\Analytics\Facades\Analytics::performQuery(
                $period,
                ['screenPageViews'],
                'pagePath'
            )->toArray() as $row) {
                $item = array_values($row);
                $topPages[] = ['page' => (string) ($item[0] ?: '/'), 'views' => (int) ($item[1] ?? 0)];
            }
            usort($topPages, fn ($a, $b) => $b['views'] <=> $a['views']);

            return [
                'configured' => true,
                'days' => $days,
                'totals' => [
                    'sessions' => (int) Arr::get($totals, 'sessions', 0),
                    'total_users' => (int) Arr::get($totals, 'totalUsers', 0),
                    'pageviews' => (int) Arr::get($totals, 'screenPageViews', 0),
                    'bounce_rate' => round((float) Arr::get($totals, 'bounceRate', 0), 2),
                ],
                'timeline' => $timeline,
                'countries' => $mapDim('countryIsoCode'),
                'top_pages' => array_slice($topPages, 0, 10),
                'referrers' => $mapDim('sessionSource'),
                'browsers' => $mapDim('browser'),
            ];
        } catch (\Throwable $e) {
            Log::warning('[MerTrackingService] getVisitorStats: ' . $e->getMessage());
            return $empty;
        }
    }

    /**
     * Gửi sự kiện chuyển đổi lên Facebook Conversion API (CAPI Server-Side)
     * Hỗ trợ các sự kiện: PageView, ViewContent, AddToCart, InitiateCheckout, Purchase
     */
    public static function sendFacebookCapiEvent(
        string $eventName,
        array $customData = [],
        array $userData = []
    ): array {
        $config = self::getSettings();
        if (! $config['fb_capi_enabled']) {
            return [
                'success' => false,
                'message' => 'Facebook Conversion API chưa được cấu hình Pixel ID hoặc Access Token.',
            ];
        }

        $pixelId = $config['fb_pixel_id'];
        $accessToken = $config['fb_capi_token'];

        // Chuẩn hóa dữ liệu người dùng (Hash SHA256 các thông tin định danh cá nhân)
        $hashedUserData = [
            'client_ip_address' => request()->ip(),
            'client_user_agent' => request()->userAgent(),
        ];

        if (! empty($userData['email'])) {
            $hashedUserData['em'] = hash('sha256', strtolower(trim($userData['email'])));
        }
        if (! empty($userData['phone'])) {
            $phone = preg_replace('/[^0-9]/', '', $userData['phone']);
            $hashedUserData['ph'] = hash('sha256', $phone);
        }
        if (! empty($userData['external_id'])) {
            $hashedUserData['external_id'] = hash('sha256', (string) $userData['external_id']);
        }

        $eventPayload = [
            'event_name' => $eventName,
            'event_time' => time(),
            'event_id' => $customData['event_id'] ?? (string) \Illuminate\Support\Str::uuid(),
            'event_source_url' => request()->fullUrl(),
            'action_source' => 'website',
            'user_data' => $hashedUserData,
            'custom_data' => array_merge([
                'currency' => 'VND',
            ], Arr::except($customData, ['event_id'])),
        ];

        $body = [
            'data' => [$eventPayload],
        ];

        if (! empty($config['fb_capi_test_code'])) {
            $body['test_event_code'] = $config['fb_capi_test_code'];
        }

        try {
            $response = Http::timeout(5)
                ->post("https://graph.facebook.com/v19.0/{$pixelId}/events?access_token={$accessToken}", $body);

            if ($response->successful()) {
                return [
                    'success' => true,
                    'event_name' => $eventName,
                    'response' => $response->json(),
                ];
            }

            Log::warning('Facebook CAPI Error Response: ' . $response->body());
            return [
                'success' => false,
                'status' => $response->status(),
                'error' => $response->json(),
            ];
        } catch (Exception $e) {
            Log::error('Facebook CAPI Exception: ' . $e->getMessage());
            return [
                'success' => false,
                'message' => $e->getMessage(),
            ];
        }
    }
}
