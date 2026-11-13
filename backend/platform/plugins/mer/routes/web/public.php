<?php

use Botble\Mer\Http\Controllers\DocV2Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Public Routes (Dev Portal Docs v2 & Referral Link Redirect)
|--------------------------------------------------------------------------
*/

// Trang Tài Liệu API Dành Cho Developer (/docs/v2) độc lập ngoài Admin
Route::get('docs/v2', [DocV2Controller::class, 'index'])->name('mer.docs.v2');

// Pretty referral link: /ref/{code}/{campaign?} (30-day cookie + target URL redirect)
Route::get('ref/{code}/{campaign?}', function (Request $request, string $code, ?string $campaign = null) {
    $code = trim($code);
    Cookie::queue('mer_ref', $code, 60 * 24 * 30);

    $targetUrl = url('/');
    if ($campaign) {
        $campaignSlug = trim($campaign);
        Cookie::queue('mer_campaign', $campaignSlug, 60 * 24 * 30);
        $camp = DB::table('mer_affiliate_campaigns')
            ->where('slug', $campaignSlug)
            ->where('status', 'active')
            ->first();
        if ($camp && ! empty($camp->target_url)) {
            $targetUrl = url($camp->target_url);
            DB::table('mer_affiliate_campaigns')->where('id', $camp->id)->increment('clicks_count');
        }
    }

    return redirect()->to($targetUrl);
})->name('mer.ref.redirect');
