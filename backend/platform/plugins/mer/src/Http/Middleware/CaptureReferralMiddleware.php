<?php

namespace Botble\Mer\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class CaptureReferralMiddleware
{
    public function handle(Request $request, Closure $next): Response
    {
        $ref = $request->query('ref');
        $campaign = $request->query('campaign');

        if ($campaign && is_string($campaign)) {
            $campaign = trim($campaign);
            if (strlen($campaign) <= 100) {
                Cookie::queue('mer_campaign', $campaign, 60 * 24 * 30);
            }
        }

        if ($ref && is_string($ref)) {
            $ref = trim($ref);
            if (strlen($ref) <= 64) {
                // Lưu cookie 30 ngày (43200 phút)
                Cookie::queue('mer_ref', $ref, 60 * 24 * 30);

                // Ghi nhận click/visit an toàn
                $this->recordClick($ref, $request, is_string($campaign) ? $campaign : null);
            }
        }

        return $next($request);
    }

    protected function recordClick(string $ref, Request $request, ?string $campaign = null): void
    {
        try {
            if (Schema::hasTable('mer_affiliate_clicks')) {
                $affiliateId = null;

                if (Schema::hasTable('ec_customers')) {
                    $customer = DB::table('ec_customers')
                        ->where('id', is_numeric($ref) ? (int) $ref : 0)
                        ->orWhere('affiliate_code', $ref)
                        ->first(['id']);
                    $affiliateId = $customer?->id;
                }

                $campaignSlug = $campaign ?: $request->cookie('mer_campaign');

                DB::table('mer_affiliate_clicks')->insert([
                    'affiliate_id' => $affiliateId,
                    'ref_code' => $ref,
                    'campaign_slug' => $campaignSlug ? substr($campaignSlug, 0, 100) : null,
                    'ip' => $request->ip(),
                    'user_agent' => substr((string) $request->userAgent(), 0, 255),
                    'referer' => substr((string) $request->header('referer'), 0, 500),
                    'landing_url' => substr((string) $request->fullUrl(), 0, 500),
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);

                if ($campaignSlug && Schema::hasTable('mer_affiliate_campaigns')) {
                    DB::table('mer_affiliate_campaigns')
                        ->where('slug', $campaignSlug)
                        ->increment('clicks_count');
                }
            }
        } catch (\Throwable) {
            // Không ngắt request nếu ghi log click lỗi
        }
    }
}
