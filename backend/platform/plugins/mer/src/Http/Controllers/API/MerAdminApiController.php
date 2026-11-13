<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Http\Controllers\AffiliateController;
use Botble\Mer\Http\Controllers\ApiEndpointController;
use Botble\Mer\Http\Controllers\CronJobController;
use Botble\Mer\Http\Controllers\FastProductImportController;
use Botble\Mer\Http\Controllers\ImportController;
use Botble\Mer\Http\Controllers\LogController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerDailyReportController;
use Botble\Mer\Http\Controllers\MerEcommerceHubController;
use Botble\Mer\Http\Controllers\MerOrderController;
use Botble\Mer\Http\Controllers\MerTagController;
use Botble\Mer\Http\Controllers\MerWarehouseController;
use Botble\Mer\Http\Controllers\ScrapeShopcomController;
use Botble\Mer\Http\Controllers\ScrapeWifiproController;
use Botble\Mer\Http\Controllers\ScraperSourceController;
use Botble\Mer\Services\ContentScraperService;
use Botble\Mer\Services\FastProductParserService;
use Botble\Setting\Supports\SettingStore;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Thin REST facade over the MER admin controllers.
 *
 * Every method delegates to the controller that already implements the
 * behaviour for the Vue admin screens, so the admin UI, anhmap/mer storefronts
 * and mer-admin all share one code path instead of a second implementation.
 */
class MerAdminApiController extends Controller
{
    private function http(): BaseHttpResponse
    {
        return app(BaseHttpResponse::class);
    }

    // ── Dashboard, analytics, alerts ────────────────────────────────────────

    public function dashboard(): JsonResponse
    {
        return response()->json([
            'error' => false,
            'data' => MerAdminDataController::getDashboardData(),
        ]);
    }

    public function analytics(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->analyticsData($request);
    }

    public function alerts(): JsonResponse
    {
        return app(MerAdminDataController::class)->alertsData();
    }

    public function resolveAlert(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->resolveAlert($request);
    }

    // ── Import & fast import ────────────────────────────────────────────────

    public function importStats(): JsonResponse
    {
        return app(MerAdminDataController::class)->importStats();
    }

    public function importRun(Request $request): BaseHttpResponse
    {
        return app(ImportController::class)->run($request, $this->http());
    }

    public function fastImportPreview(Request $request): JsonResponse
    {
        return app(FastProductImportController::class)->preview(
            $request,
            app(FastProductParserService::class)
        );
    }

    public function fastImportProcess(Request $request): BaseHttpResponse
    {
        return app(FastProductImportController::class)->process(
            $request,
            $this->http(),
            app(FastProductParserService::class)
        );
    }

    // ── Daily report (end-of-day) ───────────────────────────────────────────

    public function dailyReport(Request $request): JsonResponse
    {
        return app(MerDailyReportController::class)->data($request);
    }

    public function dailyReportApproveOrder(Request $request, int $id): JsonResponse
    {
        $request->merge(['id' => $id, 'order_id' => $request->input('order_id', $id)]);

        return app(MerDailyReportController::class)->approveOrder($request);
    }

    public function dailyReportSendCustomerEmail(Request $request, int $id): JsonResponse
    {
        $request->merge(['id' => $id, 'order_id' => $request->input('order_id', $id)]);

        return app(MerDailyReportController::class)->sendCustomerEmail($request);
    }

    public function dailyReportSendZaloMessage(Request $request, int $id): JsonResponse
    {
        $request->merge(['id' => $id, 'order_id' => $request->input('order_id', $id)]);

        return app(MerDailyReportController::class)->sendZaloMessage($request);
    }

    public function dailyReportSaveSettings(Request $request): JsonResponse
    {
        return app(MerDailyReportController::class)->saveSettings($request);
    }

    // ── Orders & shipping policy ────────────────────────────────────────────

    public function orders(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->ordersData($request);
    }

    public function orderQuickCreate(Request $request): BaseHttpResponse
    {
        return app(MerOrderController::class)->quickCreate($request, $this->http());
    }

    public function orderUpdateStatus(int $id, Request $request): BaseHttpResponse
    {
        return app(MerOrderController::class)->updateStatus($id, $request, $this->http());
    }

    public function shippingSettings(): JsonResponse
    {
        return app(MerAdminDataController::class)->shippingSettingsData();
    }

    public function shippingSettingsUpdate(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->updateShippingSettings($request);
    }

    // ── Affiliate ───────────────────────────────────────────────────────────

    public function affiliate(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->affiliate($request);
    }

    public function affiliateSaveRateV2(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->saveRateV2($request, $this->http());
    }

    public function affiliateToggleRateV2(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->toggleRateV2($request, $this->http());
    }

    public function affiliateSaveRateV1(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->saveRateV1($request, $this->http());
    }

    public function affiliateToggleRateV1(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->toggleRateV1($request, $this->http());
    }

    public function affiliateSaveBadge(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->saveBadgeRule($request, $this->http());
    }

    public function affiliateToggleBadge(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->toggleBadgeRule($request, $this->http());
    }

    public function affiliatePartnerStatus(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->updatePartnerStatus($request, $this->http());
    }

    public function affiliateWithdrawalAction(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->postWithdrawalAction($request, $this->http());
    }

    public function affiliateWithdrawalRequest(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->postWithdrawalRequest($request, $this->http());
    }

    public function affiliateSaveCampaign(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->saveCampaign($request, $this->http());
    }

    public function affiliateDeleteCampaign(Request $request, int $id): BaseHttpResponse
    {
        $request->merge(['id' => $id]);

        return app(AffiliateController::class)->deleteCampaign($request, $this->http());
    }

    public function affiliateSettle(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->settleCommissions($request, $this->http());
    }

    public function affiliateSettingsUpdate(Request $request): BaseHttpResponse
    {
        return app(AffiliateController::class)->updateSettings($request, $this->http());
    }

    // ── Scrapers (Wifipro / Shopcom / content) ──────────────────────────────

    public function wifipro(): JsonResponse
    {
        return app(MerAdminDataController::class)->wifipro();
    }

    public function wifiproUpdate(Request $request, SettingStore $settingStore): BaseHttpResponse
    {
        return app(ScrapeWifiproController::class)->update($request, $this->http(), $settingStore);
    }

    public function wifiproRun(Request $request)
    {
        return app(ScrapeWifiproController::class)->runNow($request, $this->http());
    }

    public function wifiproSyncCategories(Request $request)
    {
        return app(ScrapeWifiproController::class)->syncCategories($request, $this->http());
    }

    public function wifiproLog(): JsonResponse
    {
        return app(ScrapeWifiproController::class)->getLog();
    }

    public function shopcomUpdate(Request $request, SettingStore $settingStore)
    {
        return app(ScrapeShopcomController::class)->update($request, $this->http(), $settingStore);
    }

    public function shopcomRun(Request $request)
    {
        return app(ScrapeShopcomController::class)->runNow($request, $this->http());
    }

    public function shopcomSyncProducts(Request $request)
    {
        return app(ScrapeShopcomController::class)->syncExistingProducts($request, $this->http());
    }

    public function shopcomFixPrices(Request $request)
    {
        return app(ScrapeShopcomController::class)->fixPrices($request, $this->http());
    }

    public function shopcomUpdateInventory(Request $request)
    {
        return app(ScrapeShopcomController::class)->updateAllInventory($request, $this->http());
    }

    public function scrapersRunAll(): BaseHttpResponse
    {
        return app(ScraperSourceController::class)->runAll($this->http());
    }

    public function scrapersCleanPosts(): BaseHttpResponse
    {
        return app(ScraperSourceController::class)->cleanPosts($this->http());
    }

    public function scrapersTest(Request $request): BaseHttpResponse
    {
        return app(ScraperSourceController::class)->test(
            $request,
            app(ContentScraperService::class),
            $this->http()
        );
    }

    // ── Cron manager ────────────────────────────────────────────────────────

    public function cron(): JsonResponse
    {
        return app(MerAdminDataController::class)->cron();
    }

    public function cronUpdate(Request $request, SettingStore $settingStore): BaseHttpResponse
    {
        return app(CronJobController::class)->update($request, $this->http(), $settingStore);
    }

    public function cronSourceToggle(Request $request): BaseHttpResponse
    {
        return app(CronJobController::class)->toggleSource($request, $this->http());
    }

    public function cronSourceRun(Request $request): BaseHttpResponse
    {
        return app(CronJobController::class)->runSource($request, $this->http());
    }

    public function cronSourceLog(Request $request): JsonResponse
    {
        return app(CronJobController::class)->getSourceLog($request);
    }

    public function cronJobLog(Request $request): JsonResponse
    {
        return app(CronJobController::class)->getLog($request);
    }

    // ── API endpoint registry / logs ────────────────────────────────────────

    public function endpoints(Request $request): JsonResponse
    {
        return app(MerAdminDataController::class)->endpoints($request);
    }

    public function endpointToggleGlobal(Request $request, SettingStore $settingStore): BaseHttpResponse
    {
        return app(ApiEndpointController::class)->toggleGlobal($request, $this->http(), $settingStore);
    }

    public function endpointScanSystem(): BaseHttpResponse
    {
        return app(ApiEndpointController::class)->scanSystemRoutes($this->http());
    }

    public function endpointTest(Request $request): BaseHttpResponse
    {
        return app(ApiEndpointController::class)->test($request, $this->http());
    }

    public function logDestroy(int|string $id): BaseHttpResponse
    {
        return app(LogController::class)->destroy($id, $this->http());
    }

    // ── Tags & warehouses (admin-only operations) ───────────────────────────

    public function tagUpdate(Request $request, int $id): JsonResponse
    {
        return app(MerTagController::class)->update($request, $id);
    }

    public function tagDestroy(int $id): JsonResponse
    {
        return app(MerTagController::class)->destroy($id);
    }

    public function warehouseTransferStatus(Request $request, int $id): JsonResponse
    {
        return app(MerWarehouseController::class)->updateTransferStatus($request, $id);
    }

    // ── Attribute sets & values ─────────────────────────────────────────────

    public function attributeSetStore(Request $request): JsonResponse
    {
        return app(MerEcommerceHubController::class)->storeAttributeSet($request);
    }

    public function attributeSetUpdate(Request $request, int $id): JsonResponse
    {
        return app(MerEcommerceHubController::class)->updateAttributeSet($id, $request);
    }

    public function attributeSetDestroy(int $id): JsonResponse
    {
        return app(MerEcommerceHubController::class)->deleteAttributeSet($id);
    }

    public function attributeValueStore(Request $request): JsonResponse
    {
        return app(MerEcommerceHubController::class)->storeAttributeValue($request);
    }

    public function attributeValueDestroy(int $id): JsonResponse
    {
        return app(MerEcommerceHubController::class)->deleteAttributeValue($id);
    }
}
