<?php

use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Dashboard & Core Data Routes
|--------------------------------------------------------------------------
*/

Route::get('/', [MerShellController::class, 'dashboard'])->name('dashboard');
Route::get('dashboard', [MerShellController::class, 'dashboard'])->name('dashboard.index');
Route::get('dashboard/data', [MerAdminDataController::class, 'dashboard'])->name('dashboard.data');
Route::get('ecommerce-hub/data', [MerAdminDataController::class, 'ecommerceHubData'])->name('ecommerce-hub.data');
Route::get('core/data', [MerAdminDataController::class, 'coreCrmData'])->name('core.data');
Route::get('tintuc/data', [MerAdminDataController::class, 'tintucData'])->name('tintuc.data');
Route::get('feature/{slug}', [MerShellController::class, 'featurePlaceholder'])->name('feature');
