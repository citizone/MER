<?php

use Botble\Mer\Http\Controllers\API\ApiAffiliateController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Affiliate System Module Routes
|--------------------------------------------------------------------------
| Affiliate Stats, Commissions Approval, Wallet Ledger, Campaign Settings
*/

Route::get('affiliate/stats', [ApiAffiliateController::class, 'getStats'])->name('affiliate.stats');
Route::get('affiliate/commissions', [ApiAffiliateController::class, 'getCommissions'])->name('affiliate.commissions.index');
Route::get('affiliate/commissions/{id}', [ApiAffiliateController::class, 'getCommission'])->name('affiliate.commissions.show');
Route::put('affiliate/commissions/{id}/status', [ApiAffiliateController::class, 'updateCommissionStatus'])->name('affiliate.commissions.status');
Route::get('affiliate/wallet-ledger', [ApiAffiliateController::class, 'getWalletLedger'])->name('affiliate.wallet-ledger');
Route::get('affiliate/settings', [ApiAffiliateController::class, 'getSettings'])->name('affiliate.settings.get');
Route::put('affiliate/settings', [ApiAffiliateController::class, 'updateSettings'])->name('affiliate.settings.update');
