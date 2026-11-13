<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Services\AffiliateCommissionService;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AffiliateController extends BaseController
{
    public function __construct(protected AffiliateCommissionService $affiliateService)
    {
    }

    public function index(Request $request): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.affiliate_title'));

        $tenantId = (int) $request->input('tenant_id', 1);

        // Tự động kiểm tra & tạo bảng DB nếu chưa có (tránh 500 lỗi thiếu bảng)
        AffiliateCommissionService::ensureTablesExist();

        $allRatesV2 = [
            'personal_sales'    => $this->affiliateService->getV2Rates('personal_sales', $tenantId, false),
            'referral_director' => $this->affiliateService->getV2Rates('referral_director', $tenantId, false),
            'group_sales'       => $this->affiliateService->getV2Rates('group_sales', $tenantId, false),
            'global_pool'       => $this->affiliateService->getV2Rates('global_pool', $tenantId, false),
            'excellence_bonus'  => $this->affiliateService->getV2Rates('excellence_bonus', $tenantId, false),
        ];

        $ratesV1    = $this->affiliateService->getV1Rates($tenantId, false);
        $badgeRules = $this->affiliateService->getBadgeRules($tenantId, false);

        // Thống kê an toàn
        $totalCommissions = 0;
        $totalCommissionAmount = 0.0;
        $totalAffiliates = 0;

        try {
            if (Schema::hasTable('mer_affiliate_commissions')) {
                $totalCommissions = DB::table('mer_affiliate_commissions')->where('tenant_id', $tenantId)->count();
                $totalCommissionAmount = (float) (DB::table('mer_affiliate_commissions')
                    ->where('tenant_id', $tenantId)
                    ->where('status', '!=', 'cancelled')
                    ->sum('commission_amount') ?? 0);
            }
        } catch (\Throwable $e) {
            Log::warning('[AffiliateController] commission stats error: ' . $e->getMessage());
        }

        try {
            if (Schema::hasTable('ec_customers')) {
                if (Schema::hasColumn('ec_customers', 'affiliate_status')) {
                    $totalAffiliates = DB::table('ec_customers')->where('affiliate_status', 'active')->count();
                } else {
                    $totalAffiliates = DB::table('ec_customers')->count();
                }
            }
        } catch (\Throwable $e) {
            Log::warning('[AffiliateController] affiliates count error: ' . $e->getMessage());
        }

        $stats = [
            'is_enabled'              => $this->affiliateService->isAffiliateEnabled($tenantId),
            'method'                  => (string) $this->affiliateService->getSetting('affiliate_calculation_method', '2', $tenantId),
            'completed_statuses'      => implode(', ', $this->affiliateService->getCompletedStatuses($tenantId)),
            'budget_cap'              => (float) $this->affiliateService->getSetting('affiliate_v2_total_budget_percentage', 45, $tenantId),
            'total_commissions'       => $totalCommissions,
            'total_commission_amount' => $totalCommissionAmount,
            'total_affiliates'        => $totalAffiliates,
        ];

        // Lịch sử hoa hồng gần nhất (an toàn)
        $recentCommissions = new LengthAwarePaginator([], 0, 15);
        try {
            if (Schema::hasTable('mer_affiliate_commissions')) {
                $recentCommissions = DB::table('mer_affiliate_commissions')
                    ->where('tenant_id', $tenantId)
                    ->orderByDesc('id')
                    ->paginate(15, ['*'], 'commissions_page')
                    ->withQueryString();
            }
        } catch (\Throwable $e) {
            Log::warning('[AffiliateController] recentCommissions error: ' . $e->getMessage());
        }

        // Lịch sử sổ cái ví gần nhất (an toàn)
        $recentLedger = new LengthAwarePaginator([], 0, 15);
        try {
            if (Schema::hasTable('mer_affiliate_wallet_ledger')) {
                $recentLedger = DB::table('mer_affiliate_wallet_ledger')
                    ->where('tenant_id', $tenantId)
                    ->orderByDesc('id')
                    ->paginate(15, ['*'], 'ledger_page')
                    ->withQueryString();
            }
        } catch (\Throwable $e) {
            Log::warning('[AffiliateController] recentLedger error: ' . $e->getMessage());
        }

        $activeTab = $request->input('tab', 'overview');

        return view('plugins/mer::affiliate.index', compact(
            'stats',
            'allRatesV2',
            'ratesV1',
            'badgeRules',
            'recentCommissions',
            'recentLedger',
            'activeTab',
            'tenantId'
        ));
    }

    public function updateSettings(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $tenantId = (int) $request->input('tenant_id', 1);

        $this->affiliateService->saveSetting('affiliate_enabled', $request->has('affiliate_enabled') ? '1' : '0', trans('plugins/mer::mer.setting_affiliate_enabled_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_calculation_method', $request->input('affiliate_calculation_method', '2'), trans('plugins/mer::mer.setting_affiliate_calc_method_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_completed_statuses', $request->input('affiliate_completed_statuses', 'completed'), trans('plugins/mer::mer.setting_affiliate_completed_statuses_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_v2_total_budget_percentage', $request->input('affiliate_v2_total_budget_percentage', '45'), trans('plugins/mer::mer.setting_affiliate_v2_budget_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_default_v1_percentage', $request->input('affiliate_default_v1_percentage', '5'), trans('plugins/mer::mer.setting_affiliate_default_v1_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_mobile_warehouse_min_discount', $request->input('affiliate_mobile_warehouse_min_discount', '3'), trans('plugins/mer::mer.setting_affiliate_mobile_warehouse_desc'), true, $tenantId);
        $this->affiliateService->saveSetting('affiliate_timezone', $request->input('affiliate_timezone', 'Asia/Ho_Chi_Minh'), trans('plugins/mer::mer.setting_affiliate_timezone_desc'), true, $tenantId);

        return $response
            ->setPreviousUrl(route('mer.affiliate.index', ['tab' => 'settings']))
            ->setMessage(trans('plugins/mer::mer.affiliate_update_success'));
    }

    public function toggleRateV2(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $rate = DB::table('mer_affiliate_commission_rates_v2')->where('id', $id)->first();
        if (! $rate) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.rate_v2_not_found'));
        }

        $newState = ! (bool) $rate->is_active;
        $this->affiliateService->toggleRateV2($id, $newState);

        $statusStr = $newState ? trans('plugins/mer::mer.enabled') : trans('plugins/mer::mer.disabled');

        return $response
            ->setData(['is_active' => $newState])
            ->setMessage(trans('plugins/mer::mer.rate_toggle_success', ['status' => $statusStr]));
    }

    public function saveRateV2(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = $request->input('id') ? (int) $request->input('id') : null;
        $tenantId = (int) $request->input('tenant_id', 1);

        $data = [
            'commission_type' => $request->input('commission_type', 'personal_sales'),
            'level'           => $request->input('level') !== null && $request->input('level') !== '' ? (int) $request->input('level') : null,
            'unlock_sales'    => $request->input('unlock_sales') !== null && $request->input('unlock_sales') !== '' ? (float) $request->input('unlock_sales') : null,
            'maintain_sales'  => $request->input('maintain_sales') !== null && $request->input('maintain_sales') !== '' ? (float) $request->input('maintain_sales') : null,
            'threshold_sales' => $request->input('threshold_sales') !== null && $request->input('threshold_sales') !== '' ? (float) $request->input('threshold_sales') : null,
            'percentage'      => (float) $request->input('percentage', 0),
            'is_active'       => $request->has('is_active') ? (bool) $request->input('is_active') : true,
            'description'     => $request->input('description'),
        ];

        $this->affiliateService->saveRateV2($data, $id, $tenantId);

        return $response
            ->setPreviousUrl(route('mer.affiliate.index', ['tab' => 'rates_v2']))
            ->setMessage(trans('plugins/mer::mer.rate_v2_saved_success'));
    }

    public function toggleRateV1(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $rate = DB::table('mer_affiliate_commission_rates')->where('id', $id)->first();
        if (! $rate) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.rate_v1_not_found'));
        }

        $newState = ! (bool) $rate->is_active;
        $this->affiliateService->toggleRateV1($id, $newState);

        $statusStr = $newState ? trans('plugins/mer::mer.enabled') : trans('plugins/mer::mer.disabled');

        return $response
            ->setData(['is_active' => $newState])
            ->setMessage(trans('plugins/mer::mer.rate_v1_toggle_success', ['status' => $statusStr]));
    }

    public function saveRateV1(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = $request->input('id') ? (int) $request->input('id') : null;
        $tenantId = (int) $request->input('tenant_id', 1);

        $data = [
            'level'       => (int) $request->input('level', 1),
            'percentage'  => (float) $request->input('percentage', 0),
            'is_active'   => $request->has('is_active') ? (bool) $request->input('is_active') : true,
            'description' => $request->input('description'),
        ];

        $this->affiliateService->saveRateV1($data, $id, $tenantId);

        return $response
            ->setPreviousUrl(route('mer.affiliate.index', ['tab' => 'rates_v1']))
            ->setMessage(trans('plugins/mer::mer.rate_v1_saved_success'));
    }

    public function toggleBadgeRule(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $badge = DB::table('mer_affiliate_badge_rules')->where('id', $id)->first();
        if (! $badge) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.badge_rule_not_found'));
        }

        $newState = ! (bool) $badge->is_active;
        $this->affiliateService->toggleBadgeRule($id, $newState);

        $statusStr = $newState ? trans('plugins/mer::mer.enabled') : trans('plugins/mer::mer.disabled');

        return $response
            ->setData(['is_active' => $newState])
            ->setMessage(trans('plugins/mer::mer.badge_rule_toggle_success', ['status' => $statusStr]));
    }

    public function saveBadgeRule(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = $request->input('id') ? (int) $request->input('id') : null;
        $tenantId = (int) $request->input('tenant_id', 1);

        $data = [
            'code'        => $request->input('code'),
            'title'       => $request->input('title'),
            'description' => $request->input('description'),
            'metric'      => $request->input('metric', 'paid_commission'),
            'threshold'   => (float) ($request->input('threshold', 0)),
            'priority'    => (int) ($request->input('priority', 0)),
            'is_active'   => $request->has('is_active') ? (bool) $request->input('is_active') : true,
            'badge_color' => $request->input('badge_color'),
            'badge_icon'  => $request->input('badge_icon'),
        ];

        $this->affiliateService->saveBadgeRule($data, $id, $tenantId);

        return $response
            ->setPreviousUrl(route('mer.affiliate.index', ['tab' => 'badges']))
            ->setMessage(trans('plugins/mer::mer.badge_rule_saved_success'));
    }

    public function updatePartnerStatus(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $status = $request->input('status', 'active');

        if (Schema::hasTable('ec_customers')) {
            DB::table('ec_customers')->where('id', $id)->update(['affiliate_status' => $status]);
        }

        return $response->setMessage(trans('plugins/mer::mer.partner_status_updated_success'));
    }

    public function postWithdrawalAction(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $action = (string) $request->input('action', 'approve');
        $note = $request->input('note');

        $success = false;
        if ($action === 'approve') {
            $success = $this->affiliateService->approveWithdrawal($id, $note);
        } elseif ($action === 'paid') {
            $success = $this->affiliateService->markWithdrawalPaid($id, $note);
        } elseif ($action === 'reject') {
            $success = $this->affiliateService->rejectWithdrawal($id, $note);
        }

        if (! $success) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.withdrawal_action_failed'));
        }

        return $response->setMessage(trans('plugins/mer::mer.withdrawal_status_updated_success'));
    }

    public function postWithdrawalRequest(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $customerId = (int) $request->input('customer_id');
        $amount = (float) $request->input('amount', 0);
        $method = (string) $request->input('payout_method', 'bank');
        $tenantId = (int) $request->input('tenant_id', 1);

        $bankDetails = [
            'bank_name'           => $request->input('bank_name'),
            'bank_account_number' => $request->input('bank_account_number'),
            'bank_account_holder' => $request->input('bank_account_holder'),
            'note'                => $request->input('note'),
        ];

        $res = $this->affiliateService->requestWithdrawal($customerId, $amount, $method, $bankDetails, $tenantId);

        if ($res['error']) {
            return $response->setError()->setMessage($res['message']);
        }

        return $response->setMessage($res['message']);
    }

    public function saveCampaign(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = $request->input('id') ? (int) $request->input('id') : null;
        $tenantId = (int) $request->input('tenant_id', 1);

        $data = [
            'name'          => $request->input('name'),
            'slug'          => $request->input('slug'),
            'type'          => $request->input('type', 'product'),
            'target_url'    => $request->input('target_url', '/'),
            'rate_override' => $request->input('rate_override') !== null && $request->input('rate_override') !== '' ? (float) $request->input('rate_override') : null,
            'cookie_days'   => (int) ($request->input('cookie_days', 30)),
            'status'        => $request->input('status', 'active'),
        ];

        $this->affiliateService->saveCampaign($data, $id, $tenantId);

        return $response->setMessage(trans('plugins/mer::mer.campaign_saved_success'));
    }

    public function deleteCampaign(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $id = (int) $request->input('id');
        $deleted = $this->affiliateService->deleteCampaign($id);

        if (! $deleted) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.campaign_not_found'));
        }

        return $response->setMessage(trans('plugins/mer::mer.campaign_deleted_success'));
    }

    public function settleCommissions(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $tenantId = (int) $request->input('tenant_id', 1);
        $holdingDays = (int) $request->input('holding_days', 14);

        $settledCount = $this->affiliateService->settleHoldingCommissions($holdingDays, $tenantId);

        return $response->setMessage(trans('plugins/mer::mer.commissions_settled_success', ['count' => $settledCount]));
    }
}
