<?php

use Botble\Mer\Http\Controllers\CronJobController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Botble\Mer\Http\Controllers\ScraperSourceController;
use Botble\Mer\Http\Controllers\ScrapeShopcomController;
use Botble\Mer\Http\Controllers\ScrapeWifiproController;
use Illuminate\Support\Facades\Route;

// Quản lý Cron Jobs & Lập lịch
Route::get('cron', [MerShellController::class, 'cron'])->name('cron.index');
Route::get('cron/data', [MerAdminDataController::class, 'cron'])->name('cron.data');
Route::put('cron', [CronJobController::class, 'update'])->name('cron.update');
Route::match(['GET', 'POST'], 'cron/run', [CronJobController::class, 'run'])->name('cron.run.legacy');
Route::match(['GET', 'POST'], 'jobs/run', [CronJobController::class, 'run'])->name('cron.run');
Route::match(['GET', 'POST'], 'jobs/log', [CronJobController::class, 'getLog'])->name('cron.log');
Route::post('cron/toggle-source', [CronJobController::class, 'toggleSource'])->name('cron.toggle-source');
Route::post('cron/run-source', [CronJobController::class, 'runSource'])->name('cron.run-source');
Route::get('cron/source-log', [CronJobController::class, 'getSourceLog'])->name('cron.source-log');
Route::post('cron/store-source', [ScraperSourceController::class, 'store'])->name('cron.store-source');
Route::delete('cron/source/{source}', [ScraperSourceController::class, 'destroy'])->name('cron.delete-source');

// Shopcom Scraper Cron Settings
Route::get('scrape-shopcom', fn () => redirect()->route('mer.cron.index', ['tab' => 'shopcom']))->name('scrape-shopcom.index');
Route::match(['PUT', 'POST'], 'scrape-shopcom', [ScrapeShopcomController::class, 'update'])->name('scrape-shopcom.update');
Route::match(['GET', 'POST'], 'scrape-shopcom/run-now', [ScrapeShopcomController::class, 'runNow'])->name('scrape-shopcom.run-now');
Route::match(['GET', 'POST'], 'scrape-shopcom/update-all-inventory', [ScrapeShopcomController::class, 'updateAllInventory'])->name('scrape-shopcom.update-all-inventory');
Route::match(['GET', 'POST'], 'scrape-shopcom/sync-existing-products', [ScrapeShopcomController::class, 'syncExistingProducts'])->name('scrape-shopcom.sync-existing-products');
Route::match(['GET', 'POST'], 'scrape-shopcom/fix-prices', [ScrapeShopcomController::class, 'fixPrices'])->name('scrape-shopcom.fix-prices');

// Wifiprovn Scraper Cron Settings
Route::get('scrape-wifipro', [MerShellController::class, 'wifipro'])->name('scrape-wifipro.index');
Route::get('scrape-wifipro/data', [MerAdminDataController::class, 'wifipro'])->name('scrape-wifipro.data');
Route::match(['PUT', 'POST'], 'scrape-wifipro', [ScrapeWifiproController::class, 'update'])->name('scrape-wifipro.update');
Route::match(['GET', 'POST'], 'scrape-wifipro/run-now', [ScrapeWifiproController::class, 'runNow'])->name('scrape-wifipro.run-now');
Route::match(['GET', 'POST'], 'scrape-wifipro/sync-categories', [ScrapeWifiproController::class, 'syncCategories'])->name('scrape-wifipro.sync-categories');
Route::get('scrape-wifipro/log', [ScrapeWifiproController::class, 'getLog'])->name('scrape-wifipro.log');
