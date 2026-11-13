<?php

use Botble\Mer\Http\Controllers\API\MerTrackingApiController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Standardized SEO & Tracking Pixels Module Routes
|--------------------------------------------------------------------------
| GA4, GTM, Facebook Pixel, Facebook CAPI, Meta Box SEO, Schema, OpenGraph
*/

// 1. Mã đo lường chuyển đổi (Tracking Pixels)
Route::get('tracking/settings', [MerTrackingApiController::class, 'getSettings'])->name('mer.tracking.settings');
Route::get('tracking/admin-settings', [MerTrackingApiController::class, 'getAdminSettings'])->name('mer.tracking.admin-settings');
Route::post('tracking/settings', [MerTrackingApiController::class, 'updateSettings'])->name('mer.tracking.update');
Route::post('tracking/facebook/capi', [MerTrackingApiController::class, 'sendFacebookCapi'])->name('mer.tracking.fb-capi');
Route::get('analytics/overview', [MerTrackingApiController::class, 'getAnalyticsOverview'])->name('mer.tracking.analytics-overview');

// 2. Chuẩn hóa SEO & Rich Snippets Inspector / Update
Route::get('seo/entities', [MerTrackingApiController::class, 'getEntitiesData'])->name('mer.seo.entities');
Route::post('seo/standardize-all', [MerTrackingApiController::class, 'standardizeAll'])->name('mer.seo.standardize-all');
Route::get('seo/inspect', [MerTrackingApiController::class, 'inspectSeo'])->name('mer.seo.inspect');
Route::post('seo/update', [MerTrackingApiController::class, 'updateSeo'])->name('mer.seo.update');

// 3. Google Search Console: trạng thái + submit sitemap từng site lên Search Console
Route::get('seo/search-console', [\Botble\Mer\Http\Controllers\API\SearchConsoleController::class, 'status'])->name('mer.seo.search-console.status');
Route::post('seo/search-console/submit', [\Botble\Mer\Http\Controllers\API\SearchConsoleController::class, 'submit'])->name('mer.seo.search-console.submit');
