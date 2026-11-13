<?php

use Botble\Mer\Http\Controllers\MerEcommerceHubController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER CMS - Phân Hệ Thương Mại Điện Tử & Quản Trị Hàng Hóa (Giao diện riêng MER)
|--------------------------------------------------------------------------
*/

Route::group(['prefix' => 'categories', 'as' => 'categories.'], function (): void {
    Route::get('/', [MerShellController::class, 'categories'])->name('index');
    Route::get('data', [MerEcommerceHubController::class, 'categoriesData'])->name('data');
    Route::post('store', [MerEcommerceHubController::class, 'storeCategory'])->name('store');
    Route::put('{id}/update', [MerEcommerceHubController::class, 'updateCategory'])->name('update');
    Route::delete('{id}/delete', [MerEcommerceHubController::class, 'deleteCategory'])->name('delete');
});

Route::group(['prefix' => 'attributes', 'as' => 'attributes.'], function (): void {
    Route::get('/', [MerShellController::class, 'attributes'])->name('index');
    Route::get('data', [MerEcommerceHubController::class, 'attributesData'])->name('data');
    Route::post('set/store', [MerEcommerceHubController::class, 'storeAttributeSet'])->name('set.store');
    Route::put('set/{id}/update', [MerEcommerceHubController::class, 'updateAttributeSet'])->name('set.update');
    Route::delete('set/{id}/delete', [MerEcommerceHubController::class, 'deleteAttributeSet'])->name('set.delete');
    Route::post('value/store', [MerEcommerceHubController::class, 'storeAttributeValue'])->name('value.store');
    Route::delete('value/{id}/delete', [MerEcommerceHubController::class, 'deleteAttributeValue'])->name('value.delete');
});

Route::group(['prefix' => 'promotions', 'as' => 'promotions.'], function (): void {
    Route::get('/', [MerShellController::class, 'promotions'])->name('index');
    Route::get('data', [MerEcommerceHubController::class, 'promotionsData'])->name('data');
    Route::post('discount/store', [MerEcommerceHubController::class, 'storeDiscount'])->name('discount.store');
    Route::delete('discount/{id}/delete', [MerEcommerceHubController::class, 'deleteDiscount'])->name('discount.delete');
});

Route::group(['prefix' => 'products', 'as' => 'products.'], function (): void {
    Route::get('/', [MerShellController::class, 'products'])->name('index');
    Route::get('data', [MerEcommerceHubController::class, 'productsData'])->name('data');
    Route::put('{id}/quick-update', [MerEcommerceHubController::class, 'quickUpdateProduct'])->name('quick-update');
});

Route::group(['prefix' => 'warehouses', 'as' => 'warehouses.'], function (): void {
    Route::get('/', [MerShellController::class, 'warehouses'])->name('index');
    Route::get('data', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'data'])->name('data');
    Route::post('store', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'store'])->name('store');
    // Static paths first: "{id}/update" would otherwise swallow "inventory/update".
    Route::put('inventory/update', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'updateInventory'])->name('inventory.update');
    Route::post('transfer', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'transfer'])->name('transfer');
    Route::put('transfer/{id}/status', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'updateTransferStatus'])->name('transfer.status');
    Route::put('{id}/update', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'update'])->name('update');
    Route::delete('{id}/delete', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'destroy'])->name('delete');
});

Route::group(['prefix' => 'tags', 'as' => 'tags.'], function (): void {
    Route::get('/', [MerShellController::class, 'tags'])->name('index');
    Route::get('data', [\Botble\Mer\Http\Controllers\MerTagController::class, 'data'])->name('data');
    Route::post('store', [\Botble\Mer\Http\Controllers\MerTagController::class, 'store'])->name('store');
    Route::put('{id}/update', [\Botble\Mer\Http\Controllers\MerTagController::class, 'update'])->name('update');
    Route::delete('{id}/delete', [\Botble\Mer\Http\Controllers\MerTagController::class, 'destroy'])->name('delete');
    Route::post('sync', [\Botble\Mer\Http\Controllers\MerTagController::class, 'sync'])->name('sync');
    Route::post('batch-assign', [\Botble\Mer\Http\Controllers\MerTagController::class, 'batchAssign'])->name('batch-assign');
});

