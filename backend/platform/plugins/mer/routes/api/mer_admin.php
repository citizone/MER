<?php

use Botble\Mer\Http\Controllers\API\MerAdminApiController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Admin Feature Facade
|--------------------------------------------------------------------------
| Exposes every MER admin feature over REST so the Vue admin SPA, the
| anhmap/mer storefronts and mer-admin can share one documented contract.
| Each route delegates to the controller that already powers the admin UI.
*/

Route::prefix('mer')->name('mer.admin.')->group(function (): void {
    // Dashboard, analytics & alerts
    Route::get('dashboard', [MerAdminApiController::class, 'dashboard'])->name('dashboard');
    Route::get('analytics', [MerAdminApiController::class, 'analytics'])->name('analytics');
    Route::get('alerts', [MerAdminApiController::class, 'alerts'])->name('alerts.index');
    Route::post('alerts/{id}/resolve', [MerAdminApiController::class, 'resolveAlert'])
        ->whereNumber('id')->name('alerts.resolve');

    // Import & AI fast import
    Route::get('import/stats', [MerAdminApiController::class, 'importStats'])->name('import.stats');
    Route::post('import/run', [MerAdminApiController::class, 'importRun'])->name('import.run');
    Route::post('fast-import/preview', [MerAdminApiController::class, 'fastImportPreview'])->name('fast-import.preview');
    Route::post('fast-import/process', [MerAdminApiController::class, 'fastImportProcess'])->name('fast-import.process');

    // Daily report (end-of-day)
    Route::get('daily-report', [MerAdminApiController::class, 'dailyReport'])->name('daily-report.show');
    Route::post('daily-report/orders/{id}/approve', [MerAdminApiController::class, 'dailyReportApproveOrder'])
        ->whereNumber('id')->name('daily-report.approve');
    Route::post('daily-report/orders/{id}/send-customer-email', [MerAdminApiController::class, 'dailyReportSendCustomerEmail'])
        ->whereNumber('id')->name('daily-report.customer-email');
    Route::post('daily-report/orders/{id}/send-zalo-message', [MerAdminApiController::class, 'dailyReportSendZaloMessage'])
        ->whereNumber('id')->name('daily-report.zalo-message');
    Route::put('daily-report/settings', [MerAdminApiController::class, 'dailyReportSaveSettings'])->name('daily-report.settings');

    // Orders & shipping policy
    Route::get('orders', [MerAdminApiController::class, 'orders'])->name('orders.index');
    Route::post('orders/quick-create', [MerAdminApiController::class, 'orderQuickCreate'])->name('orders.quick-create');
    Route::put('orders/{id}/status', [MerAdminApiController::class, 'orderUpdateStatus'])
        ->whereNumber('id')->name('orders.status');
    Route::get('orders/shipping-settings', [MerAdminApiController::class, 'shippingSettings'])->name('orders.shipping.show');
    Route::put('orders/shipping-settings', [MerAdminApiController::class, 'shippingSettingsUpdate'])->name('orders.shipping.update');

    // Affiliate management
    Route::get('affiliate', [MerAdminApiController::class, 'affiliate'])->name('affiliate.show');
    Route::put('affiliate/settings', [MerAdminApiController::class, 'affiliateSettingsUpdate'])->name('affiliate.settings');
    Route::post('affiliate/rates/v2', [MerAdminApiController::class, 'affiliateSaveRateV2'])->name('affiliate.rates-v2.store');
    Route::put('affiliate/rates/v2/{id}/toggle', [MerAdminApiController::class, 'affiliateToggleRateV2'])
        ->whereNumber('id')->name('affiliate.rates-v2.toggle');
    Route::post('affiliate/rates/v1', [MerAdminApiController::class, 'affiliateSaveRateV1'])->name('affiliate.rates-v1.store');
    Route::put('affiliate/rates/v1/{id}/toggle', [MerAdminApiController::class, 'affiliateToggleRateV1'])
        ->whereNumber('id')->name('affiliate.rates-v1.toggle');
    Route::post('affiliate/badges', [MerAdminApiController::class, 'affiliateSaveBadge'])->name('affiliate.badges.store');
    Route::put('affiliate/badges/{id}/toggle', [MerAdminApiController::class, 'affiliateToggleBadge'])
        ->whereNumber('id')->name('affiliate.badges.toggle');
    Route::put('affiliate/partners/{id}/status', [MerAdminApiController::class, 'affiliatePartnerStatus'])
        ->whereNumber('id')->name('affiliate.partners.status');
    Route::post('affiliate/withdrawals/request', [MerAdminApiController::class, 'affiliateWithdrawalRequest'])->name('affiliate.withdrawals.request');
    Route::post('affiliate/withdrawals/{id}/action', [MerAdminApiController::class, 'affiliateWithdrawalAction'])
        ->whereNumber('id')->name('affiliate.withdrawals.action');
    Route::post('affiliate/campaigns', [MerAdminApiController::class, 'affiliateSaveCampaign'])->name('affiliate.campaigns.store');
    Route::delete('affiliate/campaigns/{id}', [MerAdminApiController::class, 'affiliateDeleteCampaign'])
        ->whereNumber('id')->name('affiliate.campaigns.destroy');
    Route::post('affiliate/settle', [MerAdminApiController::class, 'affiliateSettle'])->name('affiliate.settle');

    // Scrapers: Wifipro, Shopcom and the content scraper
    Route::get('scrapers/wifipro', [MerAdminApiController::class, 'wifipro'])->name('scrapers.wifipro.show');
    Route::put('scrapers/wifipro', [MerAdminApiController::class, 'wifiproUpdate'])->name('scrapers.wifipro.update');
    Route::post('scrapers/wifipro/run', [MerAdminApiController::class, 'wifiproRun'])->name('scrapers.wifipro.run');
    Route::post('scrapers/wifipro/sync-categories', [MerAdminApiController::class, 'wifiproSyncCategories'])->name('scrapers.wifipro.categories');
    Route::get('scrapers/wifipro/log', [MerAdminApiController::class, 'wifiproLog'])->name('scrapers.wifipro.log');
    Route::put('scrapers/shopcom', [MerAdminApiController::class, 'shopcomUpdate'])->name('scrapers.shopcom.update');
    Route::post('scrapers/shopcom/run', [MerAdminApiController::class, 'shopcomRun'])->name('scrapers.shopcom.run');
    Route::post('scrapers/shopcom/sync-products', [MerAdminApiController::class, 'shopcomSyncProducts'])->name('scrapers.shopcom.sync');
    Route::post('scrapers/shopcom/fix-prices', [MerAdminApiController::class, 'shopcomFixPrices'])->name('scrapers.shopcom.prices');
    Route::post('scrapers/shopcom/inventory', [MerAdminApiController::class, 'shopcomUpdateInventory'])->name('scrapers.shopcom.inventory');
    Route::post('scrapers/run-all', [MerAdminApiController::class, 'scrapersRunAll'])->name('scrapers.run-all');
    Route::post('scrapers/clean-posts', [MerAdminApiController::class, 'scrapersCleanPosts'])->name('scrapers.clean-posts');
    Route::post('scrapers/test', [MerAdminApiController::class, 'scrapersTest'])->name('scrapers.test');

    // Cron manager
    Route::get('cron', [MerAdminApiController::class, 'cron'])->name('cron.show');
    Route::put('cron', [MerAdminApiController::class, 'cronUpdate'])->name('cron.update');
    Route::post('cron/sources/{id}/toggle', [MerAdminApiController::class, 'cronSourceToggle'])
        ->whereNumber('id')->name('cron.sources.toggle');
    Route::post('cron/sources/{id}/run', [MerAdminApiController::class, 'cronSourceRun'])
        ->whereNumber('id')->name('cron.sources.run');
    Route::get('cron/sources/{id}/log', [MerAdminApiController::class, 'cronSourceLog'])
        ->whereNumber('id')->name('cron.sources.log');
    Route::get('cron/{id}/log', [MerAdminApiController::class, 'cronJobLog'])
        ->whereNumber('id')->name('cron.log');

    // API endpoint registry & logs
    Route::get('endpoints', [MerAdminApiController::class, 'endpoints'])->name('endpoints.index');
    Route::post('endpoints/toggle-global', [MerAdminApiController::class, 'endpointToggleGlobal'])->name('endpoints.toggle-global');
    Route::post('endpoints/scan-system', [MerAdminApiController::class, 'endpointScanSystem'])->name('endpoints.scan');
    Route::post('endpoints/test', [MerAdminApiController::class, 'endpointTest'])->name('endpoints.test');
    Route::delete('logs/{id}', [MerAdminApiController::class, 'logDestroy'])
        ->whereNumber('id')->name('logs.destroy');
});

// Entity-level admin operations that live in the e-commerce namespace.
Route::prefix('ecommerce')->name('mer.admin.ecommerce.')->group(function (): void {
    Route::put('tags/{id}', [MerAdminApiController::class, 'tagUpdate'])->whereNumber('id')->name('tags.update');
    Route::delete('tags/{id}', [MerAdminApiController::class, 'tagDestroy'])->whereNumber('id')->name('tags.destroy');

    Route::put('warehouses/transfers/{id}/status', [MerAdminApiController::class, 'warehouseTransferStatus'])
        ->whereNumber('id')->name('warehouses.transfers.status');

    Route::post('attribute-sets', [MerAdminApiController::class, 'attributeSetStore'])->name('attribute-sets.store');
    Route::put('attribute-sets/{id}', [MerAdminApiController::class, 'attributeSetUpdate'])->whereNumber('id')->name('attribute-sets.update');
    Route::delete('attribute-sets/{id}', [MerAdminApiController::class, 'attributeSetDestroy'])->whereNumber('id')->name('attribute-sets.destroy');
    Route::post('attribute-values', [MerAdminApiController::class, 'attributeValueStore'])->name('attribute-values.store');
    Route::delete('attribute-values/{id}', [MerAdminApiController::class, 'attributeValueDestroy'])->whereNumber('id')->name('attribute-values.destroy');
});
