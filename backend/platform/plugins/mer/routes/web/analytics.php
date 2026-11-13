<?php

use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Analytics & Deep Chart Routes
|--------------------------------------------------------------------------
*/

Route::get('analytics', [MerShellController::class, 'analytics'])->name('analytics.index');
Route::get('analytics/data', [MerAdminDataController::class, 'analyticsData'])->name('analytics.data');
