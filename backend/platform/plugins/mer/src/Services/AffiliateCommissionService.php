<?php

namespace Botble\Mer\Services;

use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

/**
 * AffiliateCommissionService
 *
 * All rates, rules, thresholds, badges, and calculation switches are dynamic & stored in database.
 * Admin can toggle on/off (is_active), adjust percentages, customize tiers without code changes.
 *
 * Tables used:
 *  - mer_affiliate_settings: General module config, toggles, budget caps, order statuses
 *  - mer_affiliate_commission_rates_v2: V2 rules (personal_sales, referral_director, group_sales, global_pool, excellence_bonus)
 *  - mer_affiliate_commission_rates: V1 flat multi-level rates
 *  - mer_affiliate_badge_rules: Badges, titles & warehouse thresholds
 *  - mer_affiliate_commissions: Commission logs
 *  - mer_affiliate_wallet_ledger: Audit ledger
 */
class AffiliateCommissionService
{
    // ─── Main entry point ────────────────────────────────────────────────────

    /**
     * Calculate and create commissions for a completed order.
     * Automatically checks global toggle & selects V1 or V2 based on DB settings.
     */
    public function calculateForOrder(
        int $orderId,
        float $orderTotal,
        ?int $customerId = null,
        ?int $affiliateReferrerId = null,
        ?int $affiliateLinkId = null,
        ?int $tenantId = null
    ): void {
        $tenantId ??= 1;

        // Bật/tắt toàn bộ module hoa hồng affiliate từ database
        if (! $this->isAffiliateEnabled($tenantId)) {
            return;
        }

        if (! $orderId || $orderTotal <= 0) {
            return;
        }

        $method = (string) $this->getSetting('affiliate_calculation_method', '2', $tenantId);

        if ($method === '2') {
            $this->calculateV2($orderId, $orderTotal, $customerId, $affiliateReferrerId, $affiliateLinkId, $tenantId);
        } else {
            $this->calculateV1($orderId, $orderTotal, $customerId, $affiliateReferrerId, $affiliateLinkId, $tenantId);
        }
    }

    // ─── V1: Simple multi-level ──────────────────────────────────────────────

    /**
     * V1: Walk up the customer hierarchy and credit each ancestor per their level rate from DB.
     */
    protected function calculateV1(
        int $orderId,
        float $orderTotal,
        ?int $customerId,
        ?int $referrerId,
        ?int $linkId,
        int $tenantId
    ): void {
        $rates = $this->getV1Rates($tenantId);
        if (empty($rates)) {
            return;
        }

        // Direct referral takes priority
        if ($referrerId) {
            $pct = (float) ($rates[0]['percentage'] ?? $this->getSetting('affiliate_default_v1_percentage', 5, $tenantId));
            $this->createPendingCommission($orderId, $orderTotal, $customerId, $referrerId, $pct, 'order', 1, 'V1 - direct referral', $linkId, $tenantId);
            return;
        }

        if (! $customerId) {
            return;
        }

        $customer = DB::table('ec_customers')->where('id', $customerId)->first();
        if (! $customer || ! $customer->parent_id) {
            return;
        }

        $pathIds = $customer->path
            ? array_reverse(array_filter(explode('/', $customer->path), fn($v) => is_numeric($v) && $v > 0))
            : [];

        if (empty($pathIds)) {
            return;
        }

        $ancestors = DB::table('ec_customers')
            ->whereIn('id', $pathIds)
            ->get()
            ->keyBy('id');

        foreach ($pathIds as $i => $ancestorId) {
            if ($i >= count($rates)) {
                break;
            }
            $ancestor = $ancestors[$ancestorId] ?? null;
            if (! $ancestor || ($ancestor->affiliate_status ?? '') !== 'active') {
                continue;
            }

            $pct = (float) ($rates[$i]['percentage'] ?? 0);
            if ($pct <= 0) {
                continue;
            }

            $this->createPendingCommission($orderId, $orderTotal, $customerId, (int) $ancestorId, $pct, 'level_' . ($i + 1), $i + 1, 'V1 - hierarchy level', $linkId, $tenantId);
        }
    }

    // ─── V2: Advanced commission system ─────────────────────────────────────

    /**
     * V2: Dynamic 5-clause system:
     *  1. Personal sales commission (% of own order)
     *  2. Referral director bonus (when F1 unlocks a higher level)
     *  3. Group sales commission (monthly system sales threshold)
     *  4. Global pool (level 5 leaders share % of sales)
     *  5. Excellence bonus (extra % when monthly sales exceed threshold)
     */
    protected function calculateV2(
        int $orderId,
        float $orderTotal,
        ?int $customerId,
        ?int $referrerId,
        ?int $linkId,
        int $tenantId
    ): void {
        $range = $this->currentMonthRange($tenantId);

        $buyer = $customerId ? DB::table('ec_customers')->where('id', $customerId)->first() : null;
        $personalBeneficiaryId = $referrerId ?: (($buyer && ($buyer->affiliate_status ?? '') === 'active') ? (int) $buyer->id : 0);

        // [1] Doanh số cá nhân (personal_sales)
        $level1Info = null;
        if ($personalBeneficiaryId) {
            $level1Info = $this->effectiveV2Level($personalBeneficiaryId, $tenantId, $range);
            if ($level1Info) {
                $this->createPendingCommission($orderId, $orderTotal, $customerId, $personalBeneficiaryId, $level1Info['pct'], 'v2_personal_sales', $level1Info['level'], "V2 - personal sales level {$level1Info['level']}", $linkId, $tenantId);

                // [5] Thưởng xuất sắc (excellence_bonus)
                $effectiveMonthly = $level1Info['monthly_sales'] + $orderTotal;
                $bonusRates = collect($this->getV2Rates('excellence_bonus', $tenantId))
                    ->where('level', $level1Info['level'])
                    ->first();

                if ($bonusRates && $effectiveMonthly >= (float) ($bonusRates['threshold'] ?? 0)) {
                    $this->createPendingCommission($orderId, $orderTotal, $customerId, $personalBeneficiaryId, (float) $bonusRates['pct'], 'v2_excellence_bonus', $level1Info['level'], "V2 - excellence bonus level {$level1Info['level']}", $linkId, $tenantId);
                }
            }
        }

        // Walk up ancestry for [2] referral director & [3] group sales
        if ($personalBeneficiaryId) {
            $self = DB::table('ec_customers')->where('id', $personalBeneficiaryId)->first();
            $pathIds = $self?->path
                ? array_reverse(array_filter(explode('/', $self->path), fn($v) => is_numeric($v) && $v > 0))
                : [];

            $directorRates = $this->getV2Rates('referral_director', $tenantId);
            $groupRates    = $this->getV2Rates('group_sales', $tenantId);
            $threshold     = (float) ($groupRates[0]['threshold'] ?? 60_000_000);

            foreach ($pathIds as $dist => $ancestorId) {
                $ancestor = DB::table('ec_customers')->where('id', $ancestorId)->first();
                if (! $ancestor || ($ancestor->affiliate_status ?? '') !== 'active') {
                    continue;
                }

                $ancLevel = $this->effectiveV2Level((int) $ancestorId, $tenantId, $range);
                if (! $ancLevel) {
                    continue;
                }

                // [2] Referral director: ancestor has higher level than personal beneficiary
                if ($level1Info && $ancLevel['level'] > ($level1Info['level'] ?? 0) && ! empty($directorRates)) {
                    $dirRate = collect($directorRates)->where('level', $ancLevel['level'])->first();
                    if ($dirRate && (float) ($dirRate['pct'] ?? 0) > 0) {
                        $this->createPendingCommission($orderId, $orderTotal, $customerId, (int) $ancestorId, (float) $dirRate['pct'], 'v2_referral_director', $dist + 1, "V2 - referral director level {$ancLevel['level']}", $linkId, $tenantId);
                    }
                }

                // [3] Group sales (monthly retained system sales >= threshold)
                if (! empty($groupRates)) {
                    $breakdown = $this->systemSalesBreakdown((int) $ancestorId, $tenantId, $range, $threshold);
                    if ($breakdown['retained'] > 0) {
                        $groupPct = (float) ($groupRates[0]['pct'] ?? 4);
                        if ($groupPct > 0) {
                            $this->upsertGroupSalesCommission($orderId, $orderTotal, $customerId, (int) $ancestorId, $groupPct, $breakdown, $range, $dist + 1, $linkId, $tenantId);
                        }
                    }
                }
            }
        }
    }

    // ─── Math helpers ────────────────────────────────────────────────────────

    /**
     * Determine a customer's effective V2 level based on lifetime unlock + monthly maintain from DB rates.
     */
    protected function effectiveV2Level(int $customerId, int $tenantId, array $range): ?array
    {
        $rates = collect($this->getV2Rates('personal_sales', $tenantId))
            ->filter(fn($r) => $r['level'] && $r['pct'] > 0)
            ->sortBy('level')
            ->values();

        if ($rates->isEmpty()) {
            return null;
        }

        $monthly  = $this->personalSales($customerId, $tenantId, $range);
        $lifetime = $this->personalSales($customerId, $tenantId);

        $winner = null;
        foreach ($rates as $rate) {
            $unlock   = (float) ($rate['unlock'] ?? 0);
            $maintain = (float) ($rate['maintain'] ?? 0);
            if ($lifetime >= $unlock && $monthly >= $maintain) {
                $winner = $rate;
            }
        }

        if (! $winner) {
            return null;
        }

        return [
            'level'          => (int) $winner['level'],
            'pct'            => (float) $winner['pct'],
            'monthly_sales'  => $monthly,
            'lifetime_sales' => $lifetime,
        ];
    }

    /**
     * Calc personal sales (direct orders + referrals) for a customer in optional date range.
     * Order statuses dynamically loaded from DB setting.
     */
    protected function personalSales(int $customerId, int $tenantId, ?array $range = null): float
    {
        $statuses = $this->getCompletedStatuses($tenantId);
        $statusIn = implode(',', array_map(fn($s) => "'" . addslashes($s) . "'", $statuses));

        $sql    = "SELECT COALESCE(SUM(total),0) AS total FROM ec_orders WHERE tenant_id = ? AND (affiliate_referrer_id = ? OR customer_id = ?) AND status IN ($statusIn)";
        $params = [$tenantId, $customerId, $customerId];

        if ($range) {
            $sql .= ' AND created_at BETWEEN ? AND ?';
            $params[] = $range['from'];
            $params[] = $range['to'];
        }

        return (float) (DB::selectOne($sql, $params)?->total ?? 0);
    }

    /**
     * Calc total "system sales" = all orders by customer and their entire downline.
     * Uses DISTINCT to avoid double-counting.
     */
    protected function systemSales(int $customerId, int $tenantId, array $range): float
    {
        $statuses = $this->getCompletedStatuses($tenantId);
        $statusIn = implode(',', array_map(fn($s) => "'" . addslashes($s) . "'", $statuses));

        $sql = "SELECT COALESCE(SUM(sub.total),0) AS total
                FROM (
                    SELECT DISTINCT o.id, o.total
                    FROM ec_orders o
                    LEFT JOIN ec_customers c ON c.id = o.customer_id
                    WHERE o.tenant_id = ?
                      AND o.status IN ($statusIn)
                      AND o.created_at BETWEEN ? AND ?
                      AND (
                          o.customer_id = ?
                          OR o.affiliate_referrer_id = ?
                          OR c.parent_id = ?
                          OR c.path = ?
                          OR c.path LIKE ?
                          OR c.path LIKE ?
                      )
                ) sub";

        $row = DB::selectOne($sql, [
            $tenantId,
            $range['from'], $range['to'],
            $customerId, $customerId, $customerId,
            "/{$customerId}",
            "/{$customerId}/%",
            "%/{$customerId}/%",
        ]);

        return (float) ($row?->total ?? 0);
    }

    /**
     * Breakdown system sales: total, breakaway branches (F1 >= threshold), retained.
     */
    protected function systemSalesBreakdown(int $customerId, int $tenantId, array $range, float $threshold): array
    {
        $total    = $this->systemSales($customerId, $tenantId, $range);
        $children = DB::table('ec_customers')->where('parent_id', $customerId)->where('tenant_id', $tenantId)->pluck('id');

        $breakaway = 0;
        $branches  = [];
        foreach ($children as $childId) {
            $branchSales = $this->systemSales((int) $childId, $tenantId, $range);
            if ($branchSales >= $threshold) {
                $breakaway += $branchSales;
                $branches[] = ['f1_id' => $childId, 'sales' => $branchSales];
            }
        }

        return ['total' => $total, 'breakaway' => $breakaway, 'retained' => max(0, $total - $breakaway), 'branches' => $branches];
    }

    // ─── Commission creation ─────────────────────────────────────────────────

    /**
     * Create a pending commission record (with dedup check + budget cap for V2).
     */
    protected function createPendingCommission(
        int $orderId,
        float $orderTotal,
        ?int $buyerId,
        int $beneficiaryId,
        float $percentage,
        string $type,
        int $levelDistance,
        string $notes,
        ?int $linkId,
        int $tenantId
    ): void {
        if (! $beneficiaryId || $percentage <= 0 || $orderTotal <= 0) {
            return;
        }

        // Dedup: check both v2_<type> and legacy <type>
        $legacyType = preg_replace('/^v2_/', '', $type);
        $exists = DB::table('mer_affiliate_commissions')
            ->where('tenant_id', $tenantId)
            ->where('order_id', $orderId)
            ->where('beneficiary_id', $beneficiaryId)
            ->whereIn('commission_type', [$type, $legacyType])
            ->exists();

        if ($exists) {
            return;
        }

        $rawAmount = round(($orderTotal * $percentage / 100) * 100) / 100;
        $payable   = $rawAmount;

        // V2: enforce total budget cap per order from DB setting
        if (str_starts_with($type, 'v2_')) {
            $budgetPct = (float) $this->getSetting('affiliate_v2_total_budget_percentage', 45, $tenantId);
            $maxBudget = $orderTotal * $budgetPct / 100;
            $spent     = (float) (DB::table('mer_affiliate_commissions')
                ->where('order_id', $orderId)
                ->where('commission_type', 'LIKE', 'v2_%')
                ->where('status', '!=', 'cancelled')
                ->sum('commission_amount') ?? 0);
            $remaining = max(0, $maxBudget - $spent);
            $payable   = min($rawAmount, $remaining);
        }

        $payable = round($payable * 100) / 100;
        if ($payable <= 0) {
            return;
        }

        try {
            $id = DB::table('mer_affiliate_commissions')->insertGetId([
                'order_id'          => $orderId,
                'buyer_id'          => $buyerId,
                'beneficiary_id'    => $beneficiaryId,
                'affiliate_link_id' => $linkId,
                'level_distance'    => $levelDistance,
                'commission_type'   => $type,
                'percentage'        => $percentage,
                'base_amount'       => $orderTotal,
                'commission_amount' => $payable,
                'status'            => 'pending',
                'notes'             => $notes,
                'tenant_id'         => $tenantId,
                'created_at'        => now(),
                'updated_at'        => now(),
            ]);

            DB::table('ec_customers')->where('id', $beneficiaryId)->increment('commission_pending_balance', $payable);
            DB::table('ec_customers')->where('id', $beneficiaryId)->increment('lifetime_commission_earned', $payable);

            $this->appendLedger([
                'tenant_id'     => $tenantId,
                'customer_id'   => $beneficiaryId,
                'order_id'      => $orderId,
                'commission_id' => $id,
                'direction'     => 'credit',
                'entry_type'    => 'commission',
                'amount'        => $payable,
                'status'        => 'posted',
                'note'          => $notes,
            ]);

            $this->refreshCustomerBadge($beneficiaryId, $tenantId);
        } catch (\Throwable $e) {
            Log::error('[MER Affiliate] createPendingCommission error: ' . $e->getMessage());
        }
    }

    /**
     * Upsert group_sales commission for a month (idempotent re-calculation).
     */
    protected function upsertGroupSalesCommission(
        int $orderId, float $orderTotal, ?int $buyerId, int $beneficiaryId,
        float $pct, array $breakdown, array $range, int $levelDistance, ?int $linkId, int $tenantId
    ): void {
        if ($pct <= 0 || $breakdown['retained'] <= 0) {
            return;
        }

        $amount   = round($breakdown['retained'] * $pct / 100 * 100) / 100;
        if ($amount <= 0) {
            return;
        }

        $monthKey = substr($range['from'], 0, 7);

        $existing = DB::table('mer_affiliate_commissions')
            ->where('tenant_id', $tenantId)
            ->where('beneficiary_id', $beneficiaryId)
            ->whereIn('commission_type', ['v2_group_sales', 'group_sales'])
            ->where('status', 'pending')
            ->whereBetween('created_at', [$range['from'], $range['to']])
            ->orderByDesc('id')
            ->first();

        if ($existing) {
            $prev  = (float) ($existing->commission_amount ?? 0);
            $delta = round(($amount - $prev) * 100) / 100;
            DB::table('mer_affiliate_commissions')->where('id', $existing->id)->update([
                'commission_amount' => $amount,
                'base_amount'       => $breakdown['retained'],
                'percentage'        => $pct,
                'notes'             => "V2 group_sales {$monthKey} retained={$breakdown['retained']}",
                'updated_at'        => now(),
            ]);
            if ($delta > 0) {
                DB::table('ec_customers')->where('id', $beneficiaryId)->increment('commission_pending_balance', $delta);
            } elseif ($delta < 0) {
                DB::table('ec_customers')->where('id', $beneficiaryId)->decrement('commission_pending_balance', abs($delta));
            }
        } else {
            $this->createPendingCommission($orderId, $breakdown['retained'], $buyerId, $beneficiaryId, $pct, 'v2_group_sales', $levelDistance, "V2 group_sales {$monthKey}", $linkId, $tenantId);
        }
    }

    // ─── Ledger ──────────────────────────────────────────────────────────────

    /**
     * Append a wallet ledger entry for auditing.
     */
    public function appendLedger(array $entry): void
    {
        $customerId = (int) ($entry['customer_id'] ?? 0);
        if (! $customerId) {
            return;
        }

        $customer = DB::table('ec_customers')->where('id', $customerId)->first();
        if (! $customer) {
            return;
        }

        $amount    = abs((float) ($entry['amount'] ?? 0));
        $direction = $entry['direction'] ?? 'credit';
        $balance   = (float) ($customer->commission_balance ?? 0);
        $balBefore = $direction === 'debit' ? $balance + $amount : $balance - $amount;

        try {
            DB::table('mer_affiliate_wallet_ledger')->insert([
                'tenant_id'      => $entry['tenant_id']    ?? 1,
                'customer_id'    => $customerId,
                'order_id'       => $entry['order_id']      ?? null,
                'payout_id'      => $entry['payout_id']     ?? null,
                'commission_id'  => $entry['commission_id'] ?? null,
                'direction'      => $direction,
                'entry_type'     => $entry['entry_type']    ?? 'commission',
                'amount'         => $amount,
                'balance_before' => $balBefore,
                'balance_after'  => $balance,
                'status'         => $entry['status']        ?? 'posted',
                'note'           => $entry['note']          ?? null,
                'created_at'     => now(),
                'updated_at'     => now(),
            ]);
        } catch (\Throwable $e) {
            Log::error('[MER Affiliate] appendLedger error: ' . $e->getMessage());
        }
    }

    // ─── Badge rules ─────────────────────────────────────────────────────────

    /**
     * Refresh a customer's badge title and mobile warehouse eligibility using active DB badge rules.
     */
    public function refreshCustomerBadge(int $customerId, int $tenantId = 1): void
    {
        $customer = DB::table('ec_customers')->where('id', $customerId)->first();
        if (! $customer) {
            return;
        }

        $rules = $this->getBadgeRules($tenantId, true);
        if ($rules->isEmpty()) {
            return;
        }

        $paidCommission = (float) ($customer->total_payout_amount ?? 0);
        $lifetimeOrder  = (float) ($customer->lifetime_order_amount ?? 0);

        $winner = null;
        foreach ($rules as $rule) {
            $threshold   = (float) ($rule->threshold ?? 0);
            $metricValue = ($rule->metric ?? '') === 'lifetime_order' ? $lifetimeOrder : $paidCommission;
            if ($metricValue >= $threshold) {
                if (! $winner
                    || (int) ($rule->priority ?? 0) > (int) ($winner->priority ?? 0)
                    || ((int) ($rule->priority ?? 0) === (int) ($winner->priority ?? 0) && $threshold > (float) ($winner->threshold ?? 0))
                ) {
                    $winner = $rule;
                }
            }
        }

        $minDiscount = (float) $this->getSetting('affiliate_mobile_warehouse_min_discount', 3, $tenantId);
        $matchedWarehouse = $rules->filter(fn($r) => ($r->metric ?? '') === 'lifetime_order' && $lifetimeOrder >= (float) ($r->threshold ?? 0));
        $hasWarehouse     = $matchedWarehouse->isNotEmpty();
        $discountPct      = $hasWarehouse ? max($minDiscount, (float) ($customer->mobile_warehouse_discount_percent ?? 0)) : 0;

        $update = [
            'badge_code'                        => $winner?->code,
            'badge_title'                       => $winner?->title,
            'badge_awarded_at'                  => $winner ? now() : null,
            'is_mobile_warehouse'               => $hasWarehouse ? 1 : 0,
            'mobile_warehouse_activated_at'     => $hasWarehouse ? ($customer->mobile_warehouse_activated_at ?? now()) : null,
            'mobile_warehouse_discount_percent' => $discountPct,
        ];

        // Only update if changed
        $needsUpdate = ($customer->badge_code !== $update['badge_code'])
            || ((int) ($customer->is_mobile_warehouse ?? 0)) !== ($hasWarehouse ? 1 : 0)
            || ((float) ($customer->mobile_warehouse_discount_percent ?? 0)) !== $discountPct;

        if ($needsUpdate) {
            DB::table('ec_customers')->where('id', $customerId)->update($update);
        }
    }

    // ─── Settings, Rates & Rules database readers ────────────────────────────

    /**
     * Check if affiliate calculation is globally enabled.
     */
    public function isAffiliateEnabled(int $tenantId = 1): bool
    {
        $val = $this->getSetting('affiliate_enabled', '1', $tenantId);
        return filter_var($val, FILTER_VALIDATE_BOOLEAN) || $val === '1' || $val === 1;
    }

    /**
     * Get valid completed order statuses for sales calculation from DB.
     */
    public function getCompletedStatuses(int $tenantId = 1): array
    {
        $raw = (string) $this->getSetting('affiliate_completed_statuses', 'completed', $tenantId);
        $arr = array_filter(array_map('trim', explode(',', $raw)));

        return ! empty($arr) ? $arr : ['completed'];
    }

    /**
     * Get setting value from mer_affiliate_settings (fallback to core settings table, then fallback value).
     */
    public function getSetting(string $key, mixed $fallback = null, int $tenantId = 1): mixed
    {
        try {
            if (Schema::hasTable('mer_affiliate_settings')) {
                $row = DB::table('mer_affiliate_settings')
                    ->where('tenant_id', $tenantId)
                    ->where('key', $key)
                    ->where('is_active', 1)
                    ->first();

                if ($row !== null) {
                    return $row->value;
                }
            }
        } catch (\Throwable) {
            // Schema might not exist yet
        }

        // Fallback to core settings table
        try {
            $val = DB::table('settings')->where('key', $key)->value('value');
            if ($val !== null) {
                return $val;
            }
        } catch (\Throwable) {
            // Core table check
        }

        return $fallback;
    }

    /**
     * Save/update a setting in mer_affiliate_settings.
     */
    public function saveSetting(string $key, mixed $value, ?string $description = null, bool $isActive = true, int $tenantId = 1): bool
    {
        $now = now();
        $payload = [
            'value'      => is_array($value) ? json_encode($value) : (string) $value,
            'is_active'  => $isActive,
            'updated_at' => $now,
        ];

        if ($description !== null) {
            $payload['description'] = $description;
        }

        $exists = DB::table('mer_affiliate_settings')
            ->where('tenant_id', $tenantId)
            ->where('key', $key)
            ->exists();

        if ($exists) {
            return DB::table('mer_affiliate_settings')
                ->where('tenant_id', $tenantId)
                ->where('key', $key)
                ->update($payload) >= 0;
        }

        $payload['tenant_id']  = $tenantId;
        $payload['key']        = $key;
        $payload['created_at'] = $now;

        return DB::table('mer_affiliate_settings')->insert($payload);
    }

    /**
     * Get V1 commission rates from DB where is_active = 1.
     */
    public function getV1Rates(int $tenantId = 1, bool $onlyActive = true): array
    {
        try {
            $query = DB::table('mer_affiliate_commission_rates')->where('tenant_id', $tenantId);
            if ($onlyActive) {
                $query->where('is_active', 1);
            }

            return $query->orderBy('level')->get()->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Save/update a V1 commission rate.
     */
    public function saveRateV1(array $data, ?int $id = null, int $tenantId = 1): int
    {
        $payload = [
            'tenant_id'   => $tenantId,
            'level'       => (int) ($data['level'] ?? 1),
            'percentage'  => (float) ($data['percentage'] ?? 0),
            'is_active'   => isset($data['is_active']) ? (bool) $data['is_active'] : true,
            'description' => $data['description'] ?? null,
            'updated_at'  => now(),
        ];

        if ($id) {
            DB::table('mer_affiliate_commission_rates')->where('id', $id)->update($payload);
            return $id;
        }

        $payload['created_at'] = now();
        return DB::table('mer_affiliate_commission_rates')->insertGetId($payload);
    }

    /**
     * Toggle V1 rate on/off.
     */
    public function toggleRateV1(int $id, bool $isActive): bool
    {
        return DB::table('mer_affiliate_commission_rates')->where('id', $id)->update([
            'is_active'  => $isActive,
            'updated_at' => now(),
        ]) >= 0;
    }

    /**
     * Get V2 rates from DB where is_active = 1.
     */
    public function getV2Rates(string $type, int $tenantId = 1, bool $onlyActive = true): array
    {
        try {
            $query = DB::table('mer_affiliate_commission_rates_v2')
                ->where('tenant_id', $tenantId)
                ->where('commission_type', $type);

            if ($onlyActive) {
                $query->where('is_active', 1);
            }

            $rows = $query->orderBy('level')->orderBy('threshold_sales')->get();

            return $rows->map(fn($r) => [
                'id'          => $r->id,
                'type'        => $r->commission_type,
                'level'       => $r->level !== null ? (int) $r->level : null,
                'unlock'      => $r->unlock_sales !== null ? (float) $r->unlock_sales : null,
                'maintain'    => $r->maintain_sales !== null ? (float) $r->maintain_sales : null,
                'threshold'   => $r->threshold_sales !== null ? (float) $r->threshold_sales : null,
                'pct'         => (float) ($r->percentage ?? 0),
                'is_active'   => (bool) ($r->is_active ?? true),
                'description' => $r->description ?? '',
            ])->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Save/update a V2 commission rate.
     */
    public function saveRateV2(array $data, ?int $id = null, int $tenantId = 1): int
    {
        $payload = [
            'tenant_id'       => $tenantId,
            'commission_type' => $data['commission_type'] ?? 'personal_sales',
            'level'           => isset($data['level']) && $data['level'] !== '' ? (int) $data['level'] : null,
            'unlock_sales'    => isset($data['unlock_sales']) && $data['unlock_sales'] !== '' ? (float) $data['unlock_sales'] : null,
            'maintain_sales'  => isset($data['maintain_sales']) && $data['maintain_sales'] !== '' ? (float) $data['maintain_sales'] : null,
            'threshold_sales' => isset($data['threshold_sales']) && $data['threshold_sales'] !== '' ? (float) $data['threshold_sales'] : null,
            'percentage'      => (float) ($data['percentage'] ?? 0),
            'is_active'       => isset($data['is_active']) ? (bool) $data['is_active'] : true,
            'description'     => $data['description'] ?? null,
            'updated_at'      => now(),
        ];

        if ($id) {
            DB::table('mer_affiliate_commission_rates_v2')->where('id', $id)->update($payload);
            return $id;
        }

        $payload['created_at'] = now();
        return DB::table('mer_affiliate_commission_rates_v2')->insertGetId($payload);
    }

    /**
     * Toggle V2 rate on/off.
     */
    public function toggleRateV2(int $id, bool $isActive): bool
    {
        return DB::table('mer_affiliate_commission_rates_v2')->where('id', $id)->update([
            'is_active'  => $isActive,
            'updated_at' => now(),
        ]) >= 0;
    }

    /**
     * Get Badge Rules from DB.
     */
    public function getBadgeRules(int $tenantId = 1, bool $onlyActive = true): Collection
    {
        try {
            $query = DB::table('mer_affiliate_badge_rules')->where('tenant_id', $tenantId);
            if ($onlyActive) {
                $query->where('is_active', 1);
            }

            return $query->orderBy('priority')->orderBy('threshold')->get();
        } catch (\Throwable) {
            return collect();
        }
    }

    /**
     * Save/update a Badge Rule.
     */
    public function saveBadgeRule(array $data, ?int $id = null, int $tenantId = 1): int
    {
        $payload = [
            'tenant_id'   => $tenantId,
            'code'        => $data['code'],
            'title'       => $data['title'],
            'description' => $data['description'] ?? null,
            'metric'      => $data['metric'] ?? 'paid_commission',
            'threshold'   => (float) ($data['threshold'] ?? 0),
            'priority'    => (int) ($data['priority'] ?? 0),
            'is_active'   => isset($data['is_active']) ? (bool) $data['is_active'] : true,
            'badge_color' => $data['badge_color'] ?? null,
            'badge_icon'  => $data['badge_icon'] ?? null,
            'updated_at'  => now(),
        ];

        if ($id) {
            DB::table('mer_affiliate_badge_rules')->where('id', $id)->update($payload);
            return $id;
        }

        $payload['created_at'] = now();
        return DB::table('mer_affiliate_badge_rules')->insertGetId($payload);
    }

    /**
     * Toggle Badge Rule on/off.
     */
    public function toggleBadgeRule(int $id, bool $isActive): bool
    {
        return DB::table('mer_affiliate_badge_rules')->where('id', $id)->update([
            'is_active'  => $isActive,
            'updated_at' => now(),
        ]) >= 0;
    }

    /**
     * Request a withdrawal for a customer/affiliate.
     */
    public function requestWithdrawal(int $customerId, float $amount, string $payoutMethod = 'bank', array $bankDetails = [], int $tenantId = 1): array
    {
        if ($amount <= 0) {
            return ['error' => true, 'message' => trans('plugins/mer::mer.withdrawal_amount_greater_than_zero')];
        }

        $customer = DB::table('ec_customers')->where('id', $customerId)->first();
        if (! $customer) {
            return ['error' => true, 'message' => trans('plugins/mer::mer.affiliate_partner_not_found')];
        }

        $avail = (float) ($customer->commission_balance ?? 0);
        if ($avail < $amount) {
            return ['error' => true, 'message' => trans('plugins/mer::mer.insufficient_wallet_balance', ['avail' => $avail, 'amount' => $amount])];
        }

        DB::beginTransaction();
        try {
            DB::table('ec_customers')->where('id', $customerId)->decrement('commission_balance', $amount);

            $withdrawId = DB::table('mer_affiliate_withdrawals')->insertGetId([
                'tenant_id'           => $tenantId,
                'customer_id'         => $customerId,
                'amount'              => $amount,
                'status'              => 'pending',
                'payout_method'       => $payoutMethod,
                'bank_name'           => $bankDetails['bank_name'] ?? null,
                'bank_account_number' => $bankDetails['bank_account_number'] ?? null,
                'bank_account_holder' => $bankDetails['bank_account_holder'] ?? null,
                'admin_note'          => $bankDetails['note'] ?? null,
                'created_at'          => now(),
                'updated_at'          => now(),
            ]);

            $this->appendLedger([
                'tenant_id'   => $tenantId,
                'customer_id' => $customerId,
                'payout_id'   => $withdrawId,
                'direction'   => 'debit',
                'entry_type'  => 'withdrawal',
                'amount'      => $amount,
                'status'      => 'locked',
                'note'        => trans('plugins/mer::mer.withdraw_note', ['id' => $withdrawId, 'method' => $payoutMethod]),
            ]);

            DB::commit();
            return ['error' => false, 'id' => $withdrawId, 'message' => trans('plugins/mer::mer.withdrawal_request_created_success')];
        } catch (\Throwable $e) {
            DB::rollBack();
            return ['error' => true, 'message' => trans('plugins/mer::mer.withdrawal_processing_error', ['error' => $e->getMessage()])];
        }
    }

    /**
     * Approve a withdrawal.
     */
    public function approveWithdrawal(int $id, ?string $note = null): bool
    {
        return DB::table('mer_affiliate_withdrawals')
            ->where('id', $id)
            ->where('status', 'pending')
            ->update([
                'status'     => 'approved',
                'admin_note' => $note ?: DB::raw('admin_note'),
                'updated_at' => now(),
            ]) > 0;
    }

    /**
     * Mark a withdrawal as paid / completed.
     */
    public function markWithdrawalPaid(int $id, ?string $note = null): bool
    {
        $w = DB::table('mer_affiliate_withdrawals')->where('id', $id)->first();
        if (! $w || $w->status === 'paid') {
            return false;
        }

        DB::beginTransaction();
        try {
            DB::table('mer_affiliate_withdrawals')
                ->where('id', $id)
                ->update([
                    'status'       => 'paid',
                    'processed_at' => now(),
                    'admin_note'   => $note ?: $w->admin_note,
                    'updated_at'   => now(),
                ]);

            DB::table('mer_affiliate_wallet_ledger')
                ->where('payout_id', $id)
                ->where('entry_type', 'withdrawal')
                ->update(['status' => 'posted', 'updated_at' => now()]);

            DB::commit();
            return true;
        } catch (\Throwable) {
            DB::rollBack();
            return false;
        }
    }

    /**
     * Reject a withdrawal and refund the locked balance back to affiliate.
     */
    public function rejectWithdrawal(int $id, ?string $note = null): bool
    {
        $w = DB::table('mer_affiliate_withdrawals')->where('id', $id)->first();
        if (! $w || $w->status === 'rejected' || $w->status === 'paid') {
            return false;
        }

        DB::beginTransaction();
        try {
            DB::table('mer_affiliate_withdrawals')
                ->where('id', $id)
                ->update([
                    'status'       => 'rejected',
                    'processed_at' => now(),
                    'admin_note'   => $note ?: $w->admin_note,
                    'updated_at'   => now(),
                ]);

            // Refund balance
            DB::table('ec_customers')->where('id', $w->customer_id)->increment('commission_balance', (float) $w->amount);

            $this->appendLedger([
                'tenant_id'   => $w->tenant_id ?? 1,
                'customer_id' => $w->customer_id,
                'payout_id'   => $id,
                'direction'   => 'credit',
                'entry_type'  => 'refund',
                'amount'      => (float) $w->amount,
                'status'      => 'posted',
                'note'        => trans('plugins/mer::mer.withdraw_refund_note', ['id' => $id, 'note' => $note ?: trans('plugins/mer::mer.rejected_by_admin')]),
            ]);

            DB::commit();
            return true;
        } catch (\Throwable) {
            DB::rollBack();
            return false;
        }
    }

    /**
     * Settle holding commissions from pending to available.
     */
    public function settleHoldingCommissions(int $holdingDays = 14, int $tenantId = 1): int
    {
        $cutoff = now()->subDays($holdingDays);
        $pending = DB::table('mer_affiliate_commissions')
            ->where('tenant_id', $tenantId)
            ->where('status', 'pending')
            ->where('created_at', '<=', $cutoff)
            ->get();

        $count = 0;
        foreach ($pending as $c) {
            DB::beginTransaction();
            try {
                DB::table('mer_affiliate_commissions')
                    ->where('id', $c->id)
                    ->update(['status' => 'approved', 'updated_at' => now()]);

                $amt = (float) $c->commission_amount;
                DB::table('ec_customers')
                    ->where('id', $c->beneficiary_id)
                    ->decrement('commission_pending_balance', $amt);

                DB::table('ec_customers')
                    ->where('id', $c->beneficiary_id)
                    ->increment('commission_balance', $amt);

                $count++;
                DB::commit();
            } catch (\Throwable $e) {
                DB::rollBack();
                Log::error("[MER Affiliate Settle] error on comm #{$c->id}: " . $e->getMessage());
            }
        }

        return $count;
    }

    /**
     * Get marketing campaigns.
     */
    public function getCampaigns(int $tenantId = 1, bool $onlyActive = false): array
    {
        try {
            $q = DB::table('mer_affiliate_campaigns')->where('tenant_id', $tenantId);
            if ($onlyActive) {
                $q->where('status', 'active');
            }
            return $q->orderByDesc('id')->get()->toArray();
        } catch (\Throwable) {
            return [];
        }
    }

    /**
     * Save/update a campaign.
     */
    public function saveCampaign(array $data, ?int $id = null, int $tenantId = 1): int
    {
        $slug = \Illuminate\Support\Str::slug($data['slug'] ?? $data['name'] ?? 'campaign');
        $payload = [
            'tenant_id'     => $tenantId,
            'name'          => $data['name'],
            'slug'          => $slug,
            'type'          => $data['type'] ?? 'product',
            'target_url'    => $data['target_url'] ?? '/',
            'rate_override' => isset($data['rate_override']) && $data['rate_override'] !== '' ? (float) $data['rate_override'] : null,
            'cookie_days'   => (int) ($data['cookie_days'] ?? 30),
            'status'        => $data['status'] ?? 'active',
            'updated_at'    => now(),
        ];

        if ($id) {
            DB::table('mer_affiliate_campaigns')->where('id', $id)->update($payload);
            return $id;
        }

        $payload['clicks_count'] = 0;
        $payload['conversions_count'] = 0;
        $payload['created_at'] = now();
        return DB::table('mer_affiliate_campaigns')->insertGetId($payload);
    }

    /**
     * Delete a campaign.
     */
    public function deleteCampaign(int $id): bool
    {
        return DB::table('mer_affiliate_campaigns')->where('id', $id)->delete() > 0;
    }

    /**
     * Get multi-level network hierarchy tree.
     */
    public function getTreeHierarchy(int $tenantId = 1): array
    {
        try {
            if (! Schema::hasTable('ec_customers')) {
                return [];
            }

            $customers = DB::table('ec_customers')
                ->select([
                    'id',
                    'name',
                    'email',
                    'phone',
                    'parent_id',
                    'affiliate_code',
                    'affiliate_status',
                    'commission_balance',
                    'lifetime_commission_earned',
                    'created_at',
                ])
                ->get();

            $earnings = [];
            if (Schema::hasTable('mer_affiliate_commissions')) {
                $sums = DB::table('mer_affiliate_commissions')
                    ->where('tenant_id', $tenantId)
                    ->where('status', '!=', 'cancelled')
                    ->select('beneficiary_id', DB::raw('sum(commission_amount) as total_earned'), DB::raw('count(*) as total_orders'))
                    ->groupBy('beneficiary_id')
                    ->get();
                foreach ($sums as $s) {
                    $earnings[$s->beneficiary_id] = [
                        'earned' => (float) $s->total_earned,
                        'orders' => (int) $s->total_orders,
                    ];
                }
            }

            // Map into dictionary
            $nodes = [];
            foreach ($customers as $c) {
                $nodes[$c->id] = [
                    'id'               => (int) $c->id,
                    'name'             => $c->name ?: 'N/A',
                    'email'            => $c->email ?: '',
                    'phone'            => $c->phone ?: '',
                    'parent_id'        => $c->parent_id ? (int) $c->parent_id : null,
                    'affiliate_code'   => $c->affiliate_code ?? ('CTV' . str_pad((string) $c->id, 5, '0', STR_PAD_LEFT)),
                    'affiliate_status' => $c->affiliate_status ?? 'active',
                    'balance'          => (float) ($c->commission_balance ?? 0),
                    'total_earned'     => $earnings[$c->id]['earned'] ?? (float) ($c->lifetime_commission_earned ?? 0),
                    'total_orders'     => $earnings[$c->id]['orders'] ?? 0,
                    'children'         => [],
                ];
            }

            // Build hierarchy
            $tree = [];
            foreach ($nodes as $id => &$node) {
                $parentId = $node['parent_id'];
                if ($parentId && isset($nodes[$parentId])) {
                    $nodes[$parentId]['children'][] = &$node;
                } else {
                    $tree[] = &$node;
                }
            }
            unset($node);

            return $tree;
        } catch (\Throwable $e) {
            Log::error('[MER Affiliate Tree] error: ' . $e->getMessage());
            return [];
        }
    }

    /**
     * Tự động tạo bảng & nạp các tỷ lệ mặc định nếu chưa có
     */
    public static function ensureTablesExist(): void
    {
        try {
            // 1. mer_affiliate_settings
            if (! Schema::hasTable('mer_affiliate_settings')) {
                Schema::create('mer_affiliate_settings', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->string('key', 100);
                    $table->longText('value')->nullable();
                    $table->string('description', 255)->nullable();
                    $table->boolean('is_active')->default(true);
                    $table->timestamps();
                    $table->unique(['tenant_id', 'key'], 'uq_affiliate_setting_tenant_key');
                });
            }

            // 2. mer_affiliate_commission_rates_v2
            if (! Schema::hasTable('mer_affiliate_commission_rates_v2')) {
                Schema::create('mer_affiliate_commission_rates_v2', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->string('commission_type', 60)->default('personal_sales');
                    $table->integer('level')->nullable();
                    $table->decimal('unlock_sales', 15, 2)->nullable();
                    $table->decimal('maintain_sales', 15, 2)->nullable();
                    $table->decimal('threshold_sales', 15, 2)->nullable();
                    $table->decimal('percentage', 5, 2)->default(0.00);
                    $table->boolean('is_active')->default(true);
                    $table->text('description')->nullable();
                    $table->timestamps();
                    $table->index(['tenant_id', 'commission_type'], 'idx_mer_affiliate_rates_v2_tenant_type');
                    $table->index('level', 'idx_mer_affiliate_rates_v2_level');
                });
            }

            // 3. mer_affiliate_commission_rates (V1)
            if (! Schema::hasTable('mer_affiliate_commission_rates')) {
                Schema::create('mer_affiliate_commission_rates', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->unsignedInteger('level');
                    $table->decimal('percentage', 5, 2)->default(0.00);
                    $table->boolean('is_active')->default(true);
                    $table->string('description', 191)->nullable();
                    $table->timestamps();
                    $table->unique(['tenant_id', 'level'], 'uq_mer_affiliate_rates_tenant_level');
                });
            }

            // 4. mer_affiliate_badge_rules
            if (! Schema::hasTable('mer_affiliate_badge_rules')) {
                Schema::create('mer_affiliate_badge_rules', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->string('code', 64);
                    $table->string('title', 191);
                    $table->text('description')->nullable();
                    $table->string('metric', 50)->default('paid_commission');
                    $table->decimal('threshold', 15, 2)->default(0.00);
                    $table->integer('priority')->default(0);
                    $table->boolean('is_active')->default(true);
                    $table->string('badge_color', 32)->nullable();
                    $table->string('badge_icon', 64)->nullable();
                    $table->timestamps();
                    $table->unique(['tenant_id', 'code'], 'uq_mer_affiliate_badge_rules_tenant_code');
                });
            }

            // 5. mer_affiliate_commissions
            if (! Schema::hasTable('mer_affiliate_commissions')) {
                Schema::create('mer_affiliate_commissions', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->unsignedBigInteger('order_id')->nullable();
                    $table->unsignedBigInteger('buyer_id')->nullable();
                    $table->unsignedBigInteger('beneficiary_id');
                    $table->unsignedBigInteger('affiliate_link_id')->nullable();
                    $table->integer('level_distance')->default(1);
                    $table->string('commission_type', 60);
                    $table->decimal('percentage', 5, 2)->default(0.00);
                    $table->decimal('base_amount', 15, 2)->default(0.00);
                    $table->decimal('commission_amount', 15, 2)->default(0.00);
                    $table->string('status', 30)->default('pending');
                    $table->text('notes')->nullable();
                    $table->timestamps();
                    $table->index(['tenant_id', 'beneficiary_id']);
                });
            }

            // 6. mer_affiliate_wallet_ledger
            if (! Schema::hasTable('mer_affiliate_wallet_ledger')) {
                Schema::create('mer_affiliate_wallet_ledger', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->unsignedBigInteger('customer_id');
                    $table->unsignedBigInteger('order_id')->nullable();
                    $table->unsignedBigInteger('payout_id')->nullable();
                    $table->unsignedBigInteger('commission_id')->nullable();
                    $table->string('direction', 20)->default('credit');
                    $table->string('entry_type', 50)->default('commission');
                    $table->decimal('amount', 15, 2)->default(0.00);
                    $table->decimal('balance_before', 15, 2)->default(0.00);
                    $table->decimal('balance_after', 15, 2)->default(0.00);
                    $table->string('status', 30)->default('posted');
                    $table->text('note')->nullable();
                    $table->timestamps();
                    $table->index(['tenant_id', 'customer_id']);
                });
            }

            // 6b. mer_affiliate_clicks
            if (! Schema::hasTable('mer_affiliate_clicks')) {
                Schema::create('mer_affiliate_clicks', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->unsignedBigInteger('affiliate_id')->nullable();
                    $table->string('ref_code', 64)->nullable();
                    $table->string('campaign_slug', 100)->nullable();
                    $table->string('ip', 45)->nullable();
                    $table->string('user_agent', 255)->nullable();
                    $table->text('referer')->nullable();
                    $table->text('landing_url')->nullable();
                    $table->timestamps();
                    $table->index(['affiliate_id', 'created_at']);
                });
            } else {
                if (! Schema::hasColumn('mer_affiliate_clicks', 'campaign_slug')) {
                    Schema::table('mer_affiliate_clicks', function (\Illuminate\Database\Schema\Blueprint $table): void {
                        $table->string('campaign_slug', 100)->nullable()->after('ref_code');
                    });
                }
            }

            // 6c. mer_affiliate_withdrawals
            if (! Schema::hasTable('mer_affiliate_withdrawals')) {
                Schema::create('mer_affiliate_withdrawals', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->unsignedBigInteger('customer_id');
                    $table->decimal('amount', 15, 2)->default(0.00);
                    $table->string('status', 30)->default('pending'); // pending, approved, paid, rejected
                    $table->string('payout_method', 50)->default('bank');
                    $table->string('bank_name', 100)->nullable();
                    $table->string('bank_account_number', 50)->nullable();
                    $table->string('bank_account_holder', 100)->nullable();
                    $table->text('admin_note')->nullable();
                    $table->timestamp('processed_at')->nullable();
                    $table->timestamps();
                    $table->index(['tenant_id', 'customer_id', 'status']);
                });
            }

            // 6d. mer_affiliate_campaigns
            if (! Schema::hasTable('mer_affiliate_campaigns')) {
                Schema::create('mer_affiliate_campaigns', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    $table->id();
                    $table->integer('tenant_id')->default(1);
                    $table->string('name', 191);
                    $table->string('slug', 191);
                    $table->string('type', 50)->default('product'); // product, category, general, seasonal
                    $table->string('target_url', 500)->nullable();
                    $table->decimal('rate_override', 5, 2)->nullable();
                    $table->integer('cookie_days')->default(30);
                    $table->integer('clicks_count')->default(0);
                    $table->integer('conversions_count')->default(0);
                    $table->string('status', 30)->default('active'); // active, paused, expired
                    $table->timestamps();
                    $table->unique(['tenant_id', 'slug'], 'uq_mer_affiliate_campaigns_slug');
                });
            }

            // 7. Nạp cấu hình mặc định nếu bảng trống
            static::seedDefaultsIfEmpty();

            // 8. Tự động thêm các cột affiliate vào ec_customers nếu chưa có
            if (Schema::hasTable('ec_customers')) {
                Schema::table('ec_customers', function (\Illuminate\Database\Schema\Blueprint $table): void {
                    if (! Schema::hasColumn('ec_customers', 'affiliate_status')) {
                        $table->string('affiliate_status', 20)->default('active')->nullable();
                    }
                    if (! Schema::hasColumn('ec_customers', 'parent_id')) {
                        $table->unsignedBigInteger('parent_id')->nullable();
                    }
                    if (! Schema::hasColumn('ec_customers', 'path')) {
                        $table->string('path', 500)->nullable();
                    }
                    if (! Schema::hasColumn('ec_customers', 'commission_balance')) {
                        $table->decimal('commission_balance', 15, 2)->default(0.00);
                    }
                    if (! Schema::hasColumn('ec_customers', 'commission_pending_balance')) {
                        $table->decimal('commission_pending_balance', 15, 2)->default(0.00);
                    }
                    if (! Schema::hasColumn('ec_customers', 'lifetime_commission_earned')) {
                        $table->decimal('lifetime_commission_earned', 15, 2)->default(0.00);
                    }
                    if (! Schema::hasColumn('ec_customers', 'affiliate_code')) {
                        $table->string('affiliate_code', 64)->nullable()->index();
                    }
                });
            }
        } catch (\Throwable $e) {
            Log::warning('[MER Affiliate] ensureTablesExist warning: ' . $e->getMessage());
        }
    }

    /**
     * Nạp dữ liệu mặc định vào các bảng nếu đang trống
     */
    public static function seedDefaultsIfEmpty(): void
    {
        try {
            $now = now();

            // Settings
            if (Schema::hasTable('mer_affiliate_settings') && DB::table('mer_affiliate_settings')->count() === 0) {
                $defaultSettings = [
                    ['key' => 'affiliate_enabled', 'value' => '1', 'description' => trans('plugins/mer::mer.setting_affiliate_enabled_desc'), 'is_active' => true],
                    ['key' => 'affiliate_calculation_method', 'value' => '2', 'description' => trans('plugins/mer::mer.setting_affiliate_calc_method_desc'), 'is_active' => true],
                    ['key' => 'affiliate_completed_statuses', 'value' => 'completed', 'description' => trans('plugins/mer::mer.setting_affiliate_completed_statuses_desc'), 'is_active' => true],
                    ['key' => 'affiliate_v2_total_budget_percentage', 'value' => '45', 'description' => trans('plugins/mer::mer.setting_affiliate_v2_budget_desc'), 'is_active' => true],
                    ['key' => 'affiliate_default_v1_percentage', 'value' => '5', 'description' => trans('plugins/mer::mer.setting_affiliate_default_v1_desc'), 'is_active' => true],
                    ['key' => 'affiliate_mobile_warehouse_min_discount', 'value' => '3', 'description' => trans('plugins/mer::mer.setting_affiliate_mobile_warehouse_desc'), 'is_active' => true],
                    ['key' => 'affiliate_timezone', 'value' => 'Asia/Ho_Chi_Minh', 'description' => trans('plugins/mer::mer.setting_affiliate_timezone_desc'), 'is_active' => true],
                ];

                foreach ($defaultSettings as $setting) {
                    DB::table('mer_affiliate_settings')->insert(array_merge($setting, [
                        'tenant_id'  => 1,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]));
                }
            }

            // Rates V2
            if (Schema::hasTable('mer_affiliate_commission_rates_v2') && DB::table('mer_affiliate_commission_rates_v2')->count() === 0) {
                $ratesV2 = [
                    ['commission_type' => 'personal_sales', 'level' => 1, 'unlock_sales' => 3000000,  'maintain_sales' => 500000,   'threshold_sales' => 1000000,  'percentage' => 10.00, 'description' => 'Hoa hồng cá nhân cấp 1'],
                    ['commission_type' => 'personal_sales', 'level' => 2, 'unlock_sales' => 6000000,  'maintain_sales' => 1000000,  'threshold_sales' => 2000000,  'percentage' => 15.00, 'description' => 'Hoa hồng cá nhân cấp 2'],
                    ['commission_type' => 'personal_sales', 'level' => 3, 'unlock_sales' => 20000000, 'maintain_sales' => 5000000,  'threshold_sales' => 10000000, 'percentage' => 25.00, 'description' => 'Hoa hồng cá nhân cấp 3'],
                    ['commission_type' => 'personal_sales', 'level' => 4, 'unlock_sales' => 40000000, 'maintain_sales' => 20000000, 'threshold_sales' => 40000000, 'percentage' => 30.00, 'description' => 'Hoa hồng cá nhân cấp 4'],
                    ['commission_type' => 'personal_sales', 'level' => 5, 'unlock_sales' => 60000000, 'maintain_sales' => 30000000, 'threshold_sales' => 60000000, 'percentage' => 35.00, 'description' => 'Hoa hồng cá nhân cấp 5'],
                    ['commission_type' => 'referral_director', 'level' => 3, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 4.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 3'],
                    ['commission_type' => 'referral_director', 'level' => 4, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 5.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 4'],
                    ['commission_type' => 'referral_director', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 6.00, 'description' => 'Thưởng giám đốc giới thiệu cấp 5'],
                    ['commission_type' => 'group_sales', 'level' => null, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 60000000, 'percentage' => 4.00, 'description' => 'Hoa hồng doanh số nhóm hệ thống'],
                    ['commission_type' => 'global_pool', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => null, 'percentage' => 3.00, 'description' => 'Quỹ đồng chia toàn cầu cấp 5'],
                    ['commission_type' => 'excellence_bonus', 'level' => 1, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 1000000,  'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 1'],
                    ['commission_type' => 'excellence_bonus', 'level' => 2, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 2000000,  'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 2'],
                    ['commission_type' => 'excellence_bonus', 'level' => 3, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 10000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 3'],
                    ['commission_type' => 'excellence_bonus', 'level' => 4, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 40000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 4'],
                    ['commission_type' => 'excellence_bonus', 'level' => 5, 'unlock_sales' => null, 'maintain_sales' => null, 'threshold_sales' => 60000000, 'percentage' => 2.00, 'description' => 'Thưởng xuất sắc cấp 5'],
                ];

                foreach ($ratesV2 as $row) {
                    DB::table('mer_affiliate_commission_rates_v2')->insert(array_merge($row, [
                        'tenant_id'  => 1,
                        'is_active'  => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]));
                }
            }

            // Rates V1
            if (Schema::hasTable('mer_affiliate_commission_rates') && DB::table('mer_affiliate_commission_rates')->count() === 0) {
                $ratesV1 = [
                    ['level' => 1, 'percentage' => 10.00, 'description' => 'Cấp F1'],
                    ['level' => 2, 'percentage' => 5.00,  'description' => 'Cấp F2'],
                    ['level' => 3, 'percentage' => 3.00,  'description' => 'Cấp F3'],
                    ['level' => 4, 'percentage' => 2.00,  'description' => 'Cấp F4'],
                    ['level' => 5, 'percentage' => 1.00,  'description' => 'Cấp F5'],
                ];

                foreach ($ratesV1 as $row) {
                    DB::table('mer_affiliate_commission_rates')->insert(array_merge($row, [
                        'tenant_id'  => 1,
                        'is_active'  => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]));
                }
            }

            // Badge Rules
            if (Schema::hasTable('mer_affiliate_badge_rules') && DB::table('mer_affiliate_badge_rules')->count() === 0) {
                $badges = [
                    ['code' => 'bronze',   'title' => trans('plugins/mer::mer.badge_bronze'),       'metric' => 'paid_commission', 'threshold' => 1000000,  'priority' => 1, 'badge_color' => '#cd7f32', 'badge_icon' => 'ti ti-medal'],
                    ['code' => 'silver',   'title' => trans('plugins/mer::mer.badge_silver'),        'metric' => 'paid_commission', 'threshold' => 5000000,  'priority' => 2, 'badge_color' => '#c0c0c0', 'badge_icon' => 'ti ti-medal-2'],
                    ['code' => 'gold',     'title' => trans('plugins/mer::mer.badge_gold'),          'metric' => 'paid_commission', 'threshold' => 20000000, 'priority' => 3, 'badge_color' => '#ffd700', 'badge_icon' => 'ti ti-crown'],
                    ['code' => 'diamond',  'title' => trans('plugins/mer::mer.badge_diamond'),       'metric' => 'paid_commission', 'threshold' => 50000000, 'priority' => 4, 'badge_color' => '#b9f2ff', 'badge_icon' => 'ti ti-diamond'],
                    ['code' => 'warehouse','title' => trans('plugins/mer::mer.mobile_warehouse_badge'),'metric' => 'lifetime_order',  'threshold' => 30000000, 'priority' => 5, 'badge_color' => '#28a745', 'badge_icon' => 'ti ti-building-warehouse'],
                ];

                foreach ($badges as $badge) {
                    DB::table('mer_affiliate_badge_rules')->insert(array_merge($badge, [
                        'tenant_id'  => 1,
                        'is_active'  => true,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]));
                }
            }

            // Campaigns default
            if (Schema::hasTable('mer_affiliate_campaigns') && DB::table('mer_affiliate_campaigns')->count() === 0) {
                DB::table('mer_affiliate_campaigns')->insert([
                    'tenant_id'         => 1,
                    'name'              => trans('plugins/mer::mer.default_campaign_name'),
                    'slug'              => 'default',
                    'type'              => 'general',
                    'target_url'        => '/',
                    'rate_override'     => null,
                    'cookie_days'       => 30,
                    'clicks_count'      => 0,
                    'conversions_count' => 0,
                    'status'            => 'active',
                    'created_at'        => $now,
                    'updated_at'        => $now,
                ]);
            }
        } catch (\Throwable $e) {
            Log::warning('[MER Affiliate] seedDefaultsIfEmpty warning: ' . $e->getMessage());
        }
    }
}

