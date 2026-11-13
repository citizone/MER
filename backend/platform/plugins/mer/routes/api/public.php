<?php

use Botble\Mer\Http\Controllers\API\ApiV2Controller;
use Botble\Mer\Http\Controllers\DocV2Controller;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Public API Routes (CORS Preflight, OpenAPI 3.0 & Documentation)
|--------------------------------------------------------------------------
*/

// CORS preflight handler
Route::options('{any}', function (\Illuminate\Http\Request $request) {
    return response()->json([], 200, \Botble\Mer\Http\Middleware\MerApiAuthMiddleware::corsHeaders($request));
})->where('any', '.*');

// Public OpenAPI 3.0 specification & Docs redirect
Route::get('openapi', [ApiV2Controller::class, 'openapi'])->name('openapi');
Route::get('docs', [DocV2Controller::class, 'index'])->name('docs');

// Public, paginated sitemaps for the two storefronts (admin URLs are excluded).
Route::get('seo/sitemaps/{site}.xml', [\Botble\Mer\Http\Controllers\API\MerSitemapController::class, 'index'])
    ->where('site', 'mer|anhmap')->name('seo.sitemaps.index');
Route::get('seo/sitemaps/{site}/{resource}/{page}.xml', [\Botble\Mer\Http\Controllers\API\MerSitemapController::class, 'page'])
    ->where(['site' => 'mer|anhmap', 'resource' => 'static|products|posts', 'page' => '[1-9][0-9]*'])->name('seo.sitemaps.page');
