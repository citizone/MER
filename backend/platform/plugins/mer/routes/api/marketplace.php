<?php

use Botble\Mer\Http\Controllers\API\ApiMarketplaceController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Marketplace Multi-Vendor Module Routes
|--------------------------------------------------------------------------
| Stores, Vendor Withdrawals, Revenues & Commission Reports
*/

// Stores
Route::get('stores', [ApiMarketplaceController::class, 'getStores'])->name('stores.index');
Route::post('stores', [ApiMarketplaceController::class, 'createStore'])->name('stores.store');
Route::get('stores/{id}', [ApiMarketplaceController::class, 'getStore'])->name('stores.show');
Route::put('stores/{id}', [ApiMarketplaceController::class, 'updateStore'])->name('stores.update');
Route::delete('stores/{id}', [ApiMarketplaceController::class, 'deleteStore'])->name('stores.destroy');

// Withdrawals
Route::get('withdrawals', [ApiMarketplaceController::class, 'getWithdrawals'])->name('withdrawals.index');
Route::get('withdrawals/{id}', [ApiMarketplaceController::class, 'getWithdrawal'])->name('withdrawals.show');
Route::post('withdrawals/{id}/approve', [ApiMarketplaceController::class, 'approveWithdrawal'])->name('withdrawals.approve');
Route::post('withdrawals/{id}/reject', [ApiMarketplaceController::class, 'rejectWithdrawal'])->name('withdrawals.reject');

// Marketplace Revenues
Route::get('marketplace/revenues', [ApiMarketplaceController::class, 'getRevenues'])->name('marketplace.revenues');
