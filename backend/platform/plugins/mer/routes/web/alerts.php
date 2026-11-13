<?php

use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Alerts & Action Center Routes
|--------------------------------------------------------------------------
*/

Route::get('alerts', [MerShellController::class, 'alerts'])->name('alerts.index');
Route::get('alerts/data', [MerAdminDataController::class, 'alertsData'])->name('alerts.data');
Route::post('alerts/resolve', [MerAdminDataController::class, 'resolveAlert'])->name('alerts.resolve');
