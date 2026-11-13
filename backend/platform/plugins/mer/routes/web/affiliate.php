<?php

use Botble\Mer\Http\Controllers\AffiliateController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

// MER Affiliate & Cấu hình Đối tác
Route::get('affiliate', [MerShellController::class, 'affiliate'])->name('affiliate.index');
Route::get('affiliate/data', [MerAdminDataController::class, 'affiliate'])->name('affiliate.data');
Route::post('affiliate/settings', [AffiliateController::class, 'updateSettings'])->name('affiliate.settings.update');
Route::post('affiliate/rate-v2/toggle', [AffiliateController::class, 'toggleRateV2'])->name('affiliate.rate-v2.toggle');
Route::post('affiliate/rate-v2', [AffiliateController::class, 'saveRateV2'])->name('affiliate.rate-v2.save');
Route::post('affiliate/rate-v1/toggle', [AffiliateController::class, 'toggleRateV1'])->name('affiliate.rate-v1.toggle');
Route::post('affiliate/rate-v1', [AffiliateController::class, 'saveRateV1'])->name('affiliate.rate-v1.save');
Route::post('affiliate/badge/toggle', [AffiliateController::class, 'toggleBadgeRule'])->name('affiliate.badge.toggle');
Route::post('affiliate/badge', [AffiliateController::class, 'saveBadgeRule'])->name('affiliate.badge.save');
Route::post('affiliate/partner-status', [AffiliateController::class, 'updatePartnerStatus'])->name('affiliate.partner-status');
Route::post('affiliate/withdrawals/action', [AffiliateController::class, 'postWithdrawalAction'])->name('affiliate.withdrawals.action');
Route::post('affiliate/withdrawals/request', [AffiliateController::class, 'postWithdrawalRequest'])->name('affiliate.withdrawals.request');
Route::post('affiliate/campaigns/save', [AffiliateController::class, 'saveCampaign'])->name('affiliate.campaigns.save');
Route::post('affiliate/campaigns/delete', [AffiliateController::class, 'deleteCampaign'])->name('affiliate.campaigns.delete');
Route::post('affiliate/settle', [AffiliateController::class, 'settleCommissions'])->name('affiliate.settle');
