<?php

use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerOrderController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Orders & Shipping Settings Routes
|--------------------------------------------------------------------------
*/

Route::get('orders', [MerShellController::class, 'orders'])->name('orders.index');
Route::get('orders/data', [MerAdminDataController::class, 'ordersData'])->name('orders.data');
Route::post('orders/quick-create', [MerOrderController::class, 'quickCreate'])->name('orders.quick-create');
Route::post('orders/{id}/update-status', [MerOrderController::class, 'updateStatus'])->name('orders.update-status');
Route::get('orders/settings', [MerShellController::class, 'shippingSettings'])->name('orders.settings');
Route::get('orders/settings/data', [MerAdminDataController::class, 'shippingSettingsData'])->name('orders.settings.data');
Route::post('orders/settings/update', [MerAdminDataController::class, 'updateShippingSettings'])->name('orders.settings.update');
