<?php

use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Botble\Mer\Http\Controllers\ScraperSourceController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Web Routes - Content Scraper (Thu Thập Nội Dung Tự Động)
|--------------------------------------------------------------------------
*/

Route::get('scraper', [MerShellController::class, 'scraperIndex'])->name('scraper.index');
Route::get('scraper/data', [MerAdminDataController::class, 'scraperSources'])->name('scraper.data');
Route::get('scraper/create', [MerShellController::class, 'scraperCreate'])->name('scraper.create');
Route::post('scraper', [ScraperSourceController::class, 'store'])->name('scraper.store');
Route::get('scraper/{source}/edit', [MerShellController::class, 'scraperEdit'])->name('scraper.edit');
Route::put('scraper/{source}', [ScraperSourceController::class, 'update'])->name('scraper.update');
Route::delete('scraper/{source}', [ScraperSourceController::class, 'destroy'])->name('scraper.destroy');
Route::post('scraper/run-all', [ScraperSourceController::class, 'runAll'])->name('scraper.run-all');
Route::post('scraper/clean-posts', [ScraperSourceController::class, 'cleanPosts'])->name('scraper.clean-posts');
Route::post('scraper/{source}/run-now', [ScraperSourceController::class, 'runNow'])->name('scraper.run-now');
Route::post('scraper/test', [ScraperSourceController::class, 'test'])->name('scraper.test');
Route::get('scraper/{source}/logs', [MerShellController::class, 'scraperLogs'])->name('scraper.logs');
Route::get('scraper/{source}/logs/data', [MerAdminDataController::class, 'scraperLogs'])->name('scraper.logs-data');
