<?php

use Botble\Mer\Http\Controllers\API\MerTrackingApiController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Chuẩn Hóa Định Danh (ID/UUID/Slug) & SEO Ads - Tracking Pixels Routes
|--------------------------------------------------------------------------
*/

Route::get('seo-tracking', [MerShellController::class, 'seoTracking'])->name('seo-tracking.index');
Route::get('seo-tracking/data', [MerTrackingApiController::class, 'getEntitiesData'])->name('seo-tracking.data');
Route::post('seo-tracking/standardize', [MerTrackingApiController::class, 'standardizeAll'])->name('seo-tracking.standardize');

// Admin-authenticated endpoints for the SEO screen (the same handlers as /api/v2,
// but reachable with the admin session + CSRF instead of an X-API-KEY).
Route::get('seo-tracking/inspect', [MerTrackingApiController::class, 'inspectSeo'])->name('seo-tracking.inspect');
Route::post('seo-tracking/update', [MerTrackingApiController::class, 'updateSeo'])->name('seo-tracking.update');
Route::get('seo-tracking/tracking-settings', [MerTrackingApiController::class, 'getSettings'])->name('seo-tracking.tracking-settings');
Route::post('seo-tracking/tracking-settings', [MerTrackingApiController::class, 'updateSettings'])->name('seo-tracking.tracking-settings.update');
Route::post('seo-tracking/facebook-capi', [MerTrackingApiController::class, 'sendFacebookCapi'])->name('seo-tracking.facebook-capi');
