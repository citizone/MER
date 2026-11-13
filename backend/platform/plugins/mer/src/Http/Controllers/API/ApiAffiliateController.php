<?php

namespace Botble\Mer\Http\Controllers\API;

use App\Http\Controllers\Controller;
use Botble\Mer\Models\MerAffiliateBadgeRule;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateSetting;
use Botble\Mer\Models\MerAffiliateWalletLedger;
use Botble\Mer\Services\AffiliateCommissionService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Schema;

class ApiAffiliateController extends Controller
{
    public function __construct(
        protected AffiliateCommissionService $affiliateService
    ) {
    }

    public function getStats(): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $stats = [
            'is_enabled' => (bool) setting('mer_affiliate_enabled', 1),
            'total_commissions' => MerAffiliateCommission::query()->count(),
            'total_commission_amount' => (float) MerAffiliateCommission::query()->whereIn('status', ['approved', 'paid'])->sum('commission_amount'),
            'pending_commission_amount' => (float) MerAffiliateCommission::query()->where('status', 'pending')->sum('commission_amount'),
            'total_affiliates' => MerAffiliateCommission::query()->distinct()->count('beneficiary_id'),
            'total_orders' => MerAffiliateCommission::query()->distinct()->count('order_id'),
        ];

        return response()->json([
            'status' => 'success',
            'data' => $stats,
        ]);
    }

    public function getCommissions(Request $request): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $query = MerAffiliateCommission::query()->with([
            'affiliate:id,name,email,phone',
            'customer:id,name,email,phone',
        ]);

        if ($status = $request->input('status')) {
            $query->where('status', $status);
        }

        if ($beneficiaryId = $request->input('beneficiary_id', $request->input('affiliate_id'))) {
            $query->where('beneficiary_id', $beneficiaryId);
        }

        if ($orderId = $request->input('order_id')) {
            $query->where('order_id', $orderId);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $commissions = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $commissions->items(),
            'pagination' => [
                'total' => $commissions->total(),
                'per_page' => $commissions->perPage(),
                'current_page' => $commissions->currentPage(),
                'last_page' => $commissions->lastPage(),
            ],
        ]);
    }

    public function getCommission(int|string $id): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $commission = MerAffiliateCommission::query()->with([
            'affiliate:id,name,email,phone',
            'customer:id,name,email,phone',
        ])->find($id);

        if (! $commission) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.commission_transaction_not_found')], 404);
        }

        return response()->json([
            'status' => 'success',
            'data' => $commission,
        ]);
    }

    public function updateCommissionStatus(int|string $id, Request $request): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $commission = MerAffiliateCommission::query()->find($id);
        if (! $commission) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.commission_transaction_not_found')], 404);
        }

        $status = $request->input('status');
        if (! in_array($status, ['pending', 'approved', 'paid', 'cancelled'])) {
            return response()->json(['status' => 'error', 'message' => trans('plugins/mer::mer.invalid_commission_status')], 422);
        }

        $commission->status = $status;
        $commission->save();

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.update_commission_status_success'),
            'data' => $commission,
        ]);
    }

    public function getWalletLedger(Request $request): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $query = MerAffiliateWalletLedger::query()->with(['customer:id,name,email,phone']);

        if ($customerId = $request->input('customer_id')) {
            $query->where('customer_id', $customerId);
        }

        if ($type = $request->input('type')) {
            $query->where('type', $type);
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $ledgers = $query->orderByDesc('id')->paginate($perPage);

        return response()->json([
            'status' => 'success',
            'data' => $ledgers->items(),
            'pagination' => [
                'total' => $ledgers->total(),
                'per_page' => $ledgers->perPage(),
                'current_page' => $ledgers->currentPage(),
                'last_page' => $ledgers->lastPage(),
            ],
        ]);
    }

    public function getSettings(): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        $settings = MerAffiliateSetting::query()->pluck('value', 'key')->all();
        $badges = MerAffiliateBadgeRule::query()->orderBy('threshold')->get();

        return response()->json([
            'status' => 'success',
            'data' => [
                'settings' => $settings,
                'badge_rules' => $badges,
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        $this->affiliateService->ensureTablesExist();

        if ($settings = $request->input('settings', [])) {
            foreach ($settings as $key => $val) {
                $this->affiliateService->saveSetting(
                    (string) $key,
                    is_array($val) ? json_encode($val) : (string) $val
                );
            }
        }

        return response()->json([
            'status' => 'success',
            'message' => trans('plugins/mer::mer.save_affiliate_settings_success'),
        ]);
    }
}
