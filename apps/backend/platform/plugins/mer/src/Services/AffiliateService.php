<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateCommissionRate;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerAffiliateSetting;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Arr;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class AffiliateService
{
    public const COMMISSION_TYPE_DIRECT = 'direct';

    public const COMMISSION_TYPE_INDIRECT = 'indirect';

    public const DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION = 3000000;

    public const DEFAULT_MAX_LEVELS = 35;

    public function generateReferralCode(?int $customerId = null): string
    {
        $seed = $customerId && $customerId > 0
            ? $customerId
            : ((int) MerCustomer::query()->max('id') + 1);

        for ($offset = 0; $offset < 5000; $offset++) {
            $code = $this->formatReferralCode($seed + $offset);

            if (! MerCustomer::query()->where('referral_code', $code)->exists()) {
                return $code;
            }
        }

        do {
            $fallback = 'AFFR' . strtoupper(Str::random(6)) . 'MER';
        } while (MerCustomer::query()->where('referral_code', $fallback)->exists());

        return $fallback;
    }

    public function ensureReferralCode(MerCustomer $customer): MerCustomer
    {
        if (! $customer->referral_code) {
            $customer->forceFill([
                'referral_code' => $this->generateReferralCode((int) $customer->getKey()),
            ])->save();
        }

        $this->createDefaultLink($customer);

        return $customer->fresh();
    }

    protected function formatReferralCode(int $sequence): string
    {
        $number = max(1, $sequence);
        $padded = str_pad((string) $number, 6, '0', STR_PAD_LEFT);

        return 'AFFR' . $padded . 'MER';
    }

    public function resolveReferrer(?string $referralCode): ?MerCustomer
    {
        $code = $this->normalizeReferralCode($referralCode);

        if (! $code) {
            return null;
        }

        return MerCustomer::query()->where('referral_code', $code)->first();
    }

    public function assignReferralHierarchy(MerCustomer $customer, ?string $referralCode): MerCustomer
    {
        $customer = $this->ensureReferralCode($customer);
        $referrer = $this->resolveReferrer($referralCode);

        if (! $referrer || $referrer->getKey() === $customer->getKey()) {
            return $customer;
        }

        $referrer = $this->ensureReferralCode($referrer);
        $pathSegments = $this->parsePathSegments($referrer->path);
        $pathSegments[] = (int) $referrer->getKey();
        $pathSegments = array_values(array_unique(array_filter($pathSegments)));

        $customer->forceFill([
            'parent_id' => $referrer->getKey(),
            'path' => $pathSegments ? '|' . implode('|', $pathSegments) . '|' : null,
        ])->save();

        return $customer->fresh();
    }

    public function submitAffiliateApplication(MerCustomer $customer, ?string $note = null): MerCustomer
    {
        $customer = $this->ensureReferralCode($customer);
        $program = $this->getProgramSettings();

        if ($customer->affiliate_status === 'active' && $customer->role === 'affiliate') {
            return $customer;
        }

        if (! (bool) Arr::get($program, 'allow_customer_application', true)) {
            throw ValidationException::withMessages([
                'application' => ['Affiliate self-application is currently disabled by administrator.'],
            ]);
        }

        $customer->forceFill([
            'affiliate_status' => 'pending',
            'affiliate_requested_at' => now(),
            'affiliate_approved_at' => null,
            'affiliate_rejected_at' => null,
            'affiliate_note' => $note,
            'commission_minimum_bypass_by_admin' => false,
            'commission_minimum_bypass_at' => null,
        ])->save();

        $this->syncCustomerLinkActivation($customer);

        MerCustomerActivityLog::log('affiliate_application_submitted', (int) $customer->getKey(), 'Affiliate application submitted', [
            'note' => $note,
        ]);

        return $customer->fresh();
    }

    public function hasEligiblePurchaseHistory(MerCustomer $customer, ?int $excludeOrderId = null): bool
    {
        $minimumAmount = $this->minimumOrderAmountForCommission();

        $query = MerOrder::query()
            ->where('customer_id', $customer->getKey())
            ->where('total', '>=', $minimumAmount)
            ->where('status', 'completed')
            ->where('payment_status', 'paid');

        if ($excludeOrderId && $excludeOrderId > 0) {
            $query->where('id', '!=', $excludeOrderId);
        }

        return $query->exists();
    }

    public function minimumOrderAmountForCommission(): float
    {
        $configured = round((float) Arr::get(
            $this->getProgramSettings(),
            'minimum_order_amount_for_commission',
            self::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION
        ), 2);

        return max(self::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION, $configured);
    }

    public function shouldProcessOrderCommission(MerOrder $order): bool
    {
        return $order->status === 'completed' && $order->payment_status === 'paid';
    }

    public function orderMeetsCommissionMinimumAmount(MerOrder $order): bool
    {
        return round((float) $order->total, 2) >= $this->minimumOrderAmountForCommission();
    }

    protected function buyerHasNoUpline(MerCustomer $buyer): bool
    {
        if ((int) ($buyer->parent_id ?? 0) > 0) {
            return false;
        }

        return empty($this->parsePathSegments((string) $buyer->path));
    }

    protected function canBypassMinimumForSubsequentOrders(MerOrder $order, ?MerCustomer $buyer = null): bool
    {
        if (! $buyer instanceof MerCustomer) {
            return false;
        }

        if (! $this->isActiveAffiliateCustomer($buyer)) {
            return false;
        }

        if (! $this->buyerHasNoUpline($buyer)) {
            return false;
        }

        return $this->hasEligiblePurchaseHistory($buyer, (int) $order->getKey());
    }

    protected function canBypassMinimumByAdminApproval(MerOrder $order, ?MerCustomer $buyer = null): bool
    {
        if (! $buyer instanceof MerCustomer) {
            return false;
        }

        if (! $this->isActiveAffiliateCustomer($buyer)) {
            return false;
        }

        if (! (bool) ($buyer->commission_minimum_bypass_by_admin ?? false)) {
            return false;
        }

        $effectiveAt = $buyer->commission_minimum_bypass_at instanceof CarbonInterface
            ? $buyer->commission_minimum_bypass_at
            : ($buyer->affiliate_approved_at instanceof CarbonInterface ? $buyer->affiliate_approved_at : null);

        if (! $effectiveAt instanceof CarbonInterface) {
            return true;
        }

        $orderReferenceAt = $this->resolveMinimumGateOrderReferenceTime($order);

        if (! $orderReferenceAt instanceof CarbonInterface) {
            return false;
        }

        return $orderReferenceAt->greaterThanOrEqualTo($effectiveAt);
    }

    protected function resolveMinimumOrderWaiverReason(MerOrder $order, ?MerCustomer $buyer = null): ?string
    {
        if ($this->orderMeetsCommissionMinimumAmount($order)) {
            return null;
        }

        if ($this->canBypassMinimumByAdminApproval($order, $buyer)) {
            return 'admin_approved';
        }

        if ($this->canBypassMinimumForSubsequentOrders($order, $buyer)) {
            return 'subsequent_eligible_order';
        }

        return null;
    }

    public function ensureOrderReferralHierarchy(MerOrder $order): void
    {
        $order = $this->syncOrderAffiliateMapping($order);

        if (! $order->customer_id || ! $order->affiliate_referrer_id) {
            return;
        }

        $order->loadMissing(['customer', 'affiliateReferrer']);

        if (! $order->customer instanceof MerCustomer || ! $order->affiliateReferrer instanceof MerCustomer) {
            return;
        }

        $buyer = $order->customer;
        $referrer = $order->affiliateReferrer;

        if ($buyer->getKey() === $referrer->getKey()) {
            return;
        }

        // Preserve the first valid referral relationship once linked.
        if ($buyer->parent_id) {
            return;
        }

        $this->assignReferralHierarchy($buyer, $referrer->referral_code);
    }

    public function syncOrderAffiliateMapping(MerOrder $order): MerOrder
    {
        $order->loadMissing([
            'customer:id,referral_code,parent_id,affiliate_status,role,status,path',
            'affiliateReferrer:id,referral_code,affiliate_status,role,status,path',
            'affiliateLink:id,customer_id,referral_code,short_code,is_active',
        ]);

        $changes = [];
        $buyer = $order->customer instanceof MerCustomer ? $order->customer : null;

        if ($buyer && ! $buyer->referral_code) {
            $buyer = $this->ensureReferralCode($buyer);
        }

        $referralCode = $this->normalizeReferralCode($order->referral_code);
        $affiliateLink = $order->affiliateLink instanceof MerAffiliateLink ? $order->affiliateLink : null;

        if (! $affiliateLink && $referralCode) {
            $affiliateLink = $this->resolveAffiliateLinkByCode($referralCode, $order->affiliate_referrer_id ? (int) $order->affiliate_referrer_id : null);

            if ($affiliateLink && (int) $order->affiliate_link_id !== (int) $affiliateLink->getKey()) {
                $changes['affiliate_link_id'] = (int) $affiliateLink->getKey();
            }
        }

        $referrer = $order->affiliateReferrer instanceof MerCustomer ? $order->affiliateReferrer : null;

        if (! $referrer && $affiliateLink?->customer_id) {
            $referrer = MerCustomer::query()->find((int) $affiliateLink->customer_id);
        }

        if (! $referrer && $referralCode) {
            $referrer = $this->resolveReferrer($referralCode);
        }

        if (! $referrer && $buyer?->parent_id) {
            $referrer = MerCustomer::query()->find((int) $buyer->parent_id);
        }

        if ($referrer && $buyer && (int) $referrer->getKey() === (int) $buyer->getKey()) {
            $referrer = null;
        }

        if ($referrer && ! $referrer->referral_code) {
            $referrer = $this->ensureReferralCode($referrer);
        }

        if ($affiliateLink && $referrer && (int) $affiliateLink->customer_id !== (int) $referrer->getKey()) {
            $linkOwner = MerCustomer::query()->find((int) $affiliateLink->customer_id);

            if ($linkOwner && (! $buyer || (int) $linkOwner->getKey() !== (int) $buyer->getKey())) {
                if (! $linkOwner->referral_code) {
                    $linkOwner = $this->ensureReferralCode($linkOwner);
                }

                $referrer = $linkOwner;
            }
        }

        if ($referrer && (int) $order->affiliate_referrer_id !== (int) $referrer->getKey()) {
            $changes['affiliate_referrer_id'] = (int) $referrer->getKey();
        }

        $resolvedReferralCode = $referralCode;

        if (! $resolvedReferralCode && $affiliateLink) {
            $resolvedReferralCode = $this->normalizeReferralCode((string) ($affiliateLink->referral_code ?: $affiliateLink->short_code));
        }

        if (! $resolvedReferralCode && $referrer) {
            $resolvedReferralCode = $this->normalizeReferralCode($referrer->referral_code);
        }

        if ($resolvedReferralCode !== $this->normalizeReferralCode($order->referral_code)) {
            $changes['referral_code'] = $resolvedReferralCode;
        }

        if (! $affiliateLink && $resolvedReferralCode) {
            $affiliateLink = $this->resolveAffiliateLinkByCode($resolvedReferralCode, $referrer?->getKey() ? (int) $referrer->getKey() : null);

            if ($affiliateLink && (int) $order->affiliate_link_id !== (int) $affiliateLink->getKey()) {
                $changes['affiliate_link_id'] = (int) $affiliateLink->getKey();
            }
        }

        if (! empty($changes)) {
            $order->forceFill($changes)->save();

            return $order->fresh([
                'customer:id,referral_code,parent_id,affiliate_status,role,status,path',
                'affiliateReferrer:id,referral_code,affiliate_status,role,status,path',
                'affiliateLink:id,customer_id,referral_code,short_code,is_active',
            ]);
        }

        return $order;
    }

    public function approveAffiliate(MerCustomer $customer, ?string $note = null): MerCustomer
    {
        $customer = $this->ensureReferralCode($customer);

        $customer->forceFill([
            'role' => $customer->role === 'admin' ? 'admin' : 'affiliate',
            'affiliate_status' => 'active',
            'affiliate_requested_at' => $customer->affiliate_requested_at ?: now(),
            'affiliate_approved_at' => now(),
            'affiliate_rejected_at' => null,
            'affiliate_note' => $note,
            'commission_minimum_bypass_by_admin' => true,
            'commission_minimum_bypass_at' => $customer->commission_minimum_bypass_at ?: now(),
        ])->save();

        $this->syncCustomerLinkActivation($customer);

        MerCustomerActivityLog::log('affiliate_application_approved', (int) $customer->getKey(), 'Affiliate application approved', [
            'note' => $note,
        ]);

        return $customer->fresh();
    }

    public function rejectAffiliate(MerCustomer $customer, ?string $note = null): MerCustomer
    {
        $customer->forceFill([
            'role' => $customer->role === 'admin' ? 'admin' : 'customer',
            'affiliate_status' => 'rejected',
            'affiliate_rejected_at' => now(),
            'affiliate_note' => $note,
            'commission_minimum_bypass_by_admin' => false,
            'commission_minimum_bypass_at' => null,
        ])->save();

        $this->syncCustomerLinkActivation($customer);

        MerCustomerActivityLog::log('affiliate_application_rejected', (int) $customer->getKey(), 'Affiliate application rejected', [
            'note' => $note,
        ]);

        return $customer->fresh();
    }

    public function deactivateAffiliate(MerCustomer $customer, ?string $note = null): MerCustomer
    {
        $customer->forceFill([
            'role' => $customer->role === 'admin' ? 'admin' : 'customer',
            'affiliate_status' => 'inactive',
            'affiliate_note' => $note,
            'commission_minimum_bypass_by_admin' => false,
            'commission_minimum_bypass_at' => null,
        ])->save();

        $this->syncCustomerLinkActivation($customer);

        return $customer->fresh();
    }

    public function canUseAffiliateFeatures(MerCustomer $customer): bool
    {
        return $customer->status === 'active'
            && in_array($customer->role, ['affiliate', 'admin'], true)
            && $customer->affiliate_status === 'active';
    }

    public function createDefaultLink(MerCustomer $customer): MerAffiliateLink
    {
        $destinationUrl = (string) Arr::get($this->getProgramSettings(), 'default_destination_url', url('/'));

        return MerAffiliateLink::query()->updateOrCreate(
            [
                'customer_id' => $customer->getKey(),
                'short_code' => (string) $customer->referral_code,
            ],
            [
                'name' => 'Default Referral Link',
                'referral_code' => (string) $customer->referral_code,
                'slug' => Str::slug($customer->full_name ?: $customer->email ?: 'affiliate-' . $customer->getKey()),
                'destination_url' => rtrim($destinationUrl, '/') . '/?ref=' . $customer->referral_code,
                'coupon_code' => null,
                'is_active' => $this->canUseAffiliateFeatures($customer),
                'metadata' => ['system' => true],
            ]
        );
    }

    public function syncCustomerLinkActivation(MerCustomer $customer): void
    {
        $isActive = $this->canUseAffiliateFeatures($customer);

        $customer->affiliateLinks()->update([
            'is_active' => $isActive,
        ]);

        $this->createDefaultLink($customer);
    }

    public function createLink(MerCustomer $customer, array $attributes): MerAffiliateLink
    {
        $customer = $this->ensureReferralCode($customer);
        $destinationUrl = Arr::get($attributes, 'destination_url') ?: Arr::get($this->getProgramSettings(), 'default_destination_url', url('/'));

        return MerAffiliateLink::query()->create([
            'customer_id' => $customer->getKey(),
            'name' => (string) $attributes['name'],
            'referral_code' => $customer->referral_code,
            'slug' => Arr::get($attributes, 'slug') ?: Str::slug((string) $attributes['name']),
            'short_code' => $this->generateUniqueShortCode(),
            'destination_url' => rtrim((string) $destinationUrl, '/') . '/?ref=' . $customer->referral_code,
            'coupon_code' => Arr::get($attributes, 'coupon_code'),
            'is_active' => $this->canUseAffiliateFeatures($customer) && (bool) Arr::get($attributes, 'is_active', true),
            'metadata' => Arr::get($attributes, 'metadata', []),
        ]);
    }

    public function syncCommissionsForOrder(MerOrder $order): void
    {
        $order = $this->syncOrderAffiliateMapping($order);

        if ($order->commission_synced_at && $order->commission_status !== 'not_applicable') {
            return;
        }

        $order->loadMissing(['customer', 'affiliateReferrer', 'affiliateLink']);
        $this->ensureOrderReferralHierarchy($order);
        $buyerForMinimumGate = $order->customer instanceof MerCustomer ? $order->customer : null;
        $rawMeetsMinimumOrderAmount = $this->orderMeetsCommissionMinimumAmount($order);
        $minimumOrderWaiverReason = $this->resolveMinimumOrderWaiverReason($order, $buyerForMinimumGate);
        $passesMinimumOrderGate = $rawMeetsMinimumOrderAmount || $minimumOrderWaiverReason !== null;

        if (! $this->shouldProcessOrderCommission($order)) {
            $this->markOrderAsNotApplicable($order, 'Order must be completed and paid before commission can be processed.');

            return;
        }

        if (! $passesMinimumOrderGate) {
            $minimumAmount = $this->minimumOrderAmountForCommission();

            $this->markOrderAsNotApplicable(
                $order,
                sprintf(
                    'Order total is below the minimum commission threshold (%s).',
                    number_format($minimumAmount, 0, '.', '')
                )
            );

            MerOrderLog::log((int) $order->getKey(), 'commission_skipped', 'warning', 'Affiliate commission skipped due to minimum order amount', [
                'order_code' => $order->order_code,
                'minimum_order_amount_for_commission' => $minimumAmount,
                'order_total' => (float) $order->total,
            ]);

            return;
        }

        if (! $rawMeetsMinimumOrderAmount && $minimumOrderWaiverReason !== null) {
            $waiverMessage = $minimumOrderWaiverReason === 'admin_approved'
                ? 'Commission minimum amount was waived by admin approval.'
                : 'Commission minimum amount was waived for subsequent eligible order';

            MerOrderLog::log((int) $order->getKey(), 'commission_minimum_waived', 'info', $waiverMessage, [
                'order_code' => $order->order_code,
                'buyer_id' => $order->customer_id,
                'minimum_order_amount_for_commission' => $this->minimumOrderAmountForCommission(),
                'order_total' => (float) $order->total,
                'waiver_reason' => $minimumOrderWaiverReason,
            ]);
        }

        $context = $this->resolveCommissionContext($order, true);
        /** @var MerCustomer|null $buyer */
        $buyer = $context['buyer'];
        /** @var MerCustomer|null $anchor */
        $anchor = $context['anchor'];
        $anchorSource = (string) ($context['anchor_source'] ?? 'none');
        $buyerCanAutoActivate = (bool) ($context['buyer_can_auto_activate'] ?? false);
        $buyerWasAutoActivated = (bool) ($context['buyer_was_auto_activated'] ?? false);
        $buyerHasAffiliateRole = (bool) ($context['buyer_has_affiliate_role'] ?? false);
        $buyerIsActiveAffiliate = (bool) ($context['buyer_is_active_affiliate'] ?? false);

        if (! $buyer || ! $this->isCustomerAccountActive($buyer)) {
            $this->markOrderAsNotApplicable(
                $order,
                $buyer
                    ? 'Buyer account is not active. Commission is not applicable.'
                    : 'Order has no buyer account. Commission is not applicable.'
            );

            MerOrderLog::log((int) $order->getKey(), 'commission_skipped', 'warning', 'Affiliate commission skipped because buyer account is missing or inactive', [
                'order_code' => $order->order_code,
                'buyer_id' => $order->customer_id,
            ]);

            return;
        }

        if (! $anchor) {
            $note = 'No eligible affiliate commission for this order.';

            if ($buyerWasAutoActivated || $buyerCanAutoActivate) {
                $note = 'Buyer was qualified for affiliate activation but no eligible referrer/upline exists for direct commission.';
            } elseif (! $buyerHasAffiliateRole && ! $buyerCanAutoActivate) {
                $note = 'Buyer role is customer and this order does not qualify for affiliate activation. Commission is not applicable.';
            } elseif (! $buyerIsActiveAffiliate) {
                $note = 'Buyer affiliate account is not active. Commission is not applicable.';
            }

            $this->markOrderAsNotApplicable(
                $order,
                $note
            );

            MerOrderLog::log((int) $order->getKey(), 'commission_skipped', 'warning', 'Affiliate commission skipped because no direct beneficiary anchor was resolved', [
                'order_code' => $order->order_code,
                'buyer_id' => $order->customer_id,
                'buyer_role' => (string) ($context['buyer_role'] ?? ''),
                'buyer_can_auto_activate' => $buyerCanAutoActivate,
                'buyer_was_auto_activated' => $buyerWasAutoActivated,
            ]);

            return;
        }

        $maxLevels = $this->maxCommissionLevels();
        $rates = MerAffiliateCommissionRate::query()
            ->where('level', '<=', $maxLevels)
            ->orderBy('level')
            ->get()
            ->keyBy('level');
        $flow = $this->buildCommissionFlow($order, $maxLevels, $anchor);

        if ($flow->isEmpty()) {
            $this->markOrderAsNotApplicable($order, 'No active upline affiliate found for commission distribution.');

            MerOrderLog::log((int) $order->getKey(), 'commission_skipped', 'warning', 'Affiliate commission skipped because no active upline affiliate was found', [
                'order_code' => $order->order_code,
                'buyer_id' => $order->customer_id,
                'anchor_source' => $anchorSource,
                'anchor_customer_id' => (int) $anchor->getKey(),
            ]);

            return;
        }

        $created = 0;
        $directCount = 0;
        $baseAmount = round((float) $order->total, 2);

        DB::transaction(function () use ($order, $flow, $rates, $baseAmount, &$created, &$directCount): void {
            $beneficiaries = MerCustomer::query()
                ->whereIn('id', $flow->pluck('beneficiary_id')->unique()->values()->all())
                ->get()
                ->keyBy('id');

            foreach ($flow as $item) {
                $level = (int) $item['level_distance'];
                $rate = $rates->get($level);

                if (! $rate || ! (bool) $rate->is_active) {
                    continue;
                }

                $beneficiary = $beneficiaries->get((int) $item['beneficiary_id']);

                if (! $beneficiary || ! $this->canUseAffiliateFeatures($beneficiary)) {
                    continue;
                }

                $commissionAmount = round($baseAmount * ((float) $rate->percentage / 100), 2);

                if ($commissionAmount <= 0) {
                    continue;
                }

                $commissionPayload = [
                    'order_id' => $order->getKey(),
                    'buyer_id' => $order->customer_id,
                    'beneficiary_id' => $beneficiary->getKey(),
                    'affiliate_link_id' => $order->affiliate_link_id,
                    'level_distance' => $level,
                    'percentage' => $rate->percentage,
                    'base_amount' => $baseAmount,
                    'commission_amount' => $commissionAmount,
                    'status' => 'pending',
                    'notes' => sprintf(
                        'Auto-generated from order %s (%s commission, level F%s).',
                        $order->order_code,
                        $item['commission_type'],
                        $level
                    ),
                ];

                if ($this->supportsCommissionTypeColumn()) {
                    $commissionPayload['commission_type'] = $item['commission_type'];
                }

                MerAffiliateCommission::query()->create($commissionPayload);

                $beneficiary->increment('commission_pending_balance', $commissionAmount);
                $created++;

                if ($item['commission_type'] === self::COMMISSION_TYPE_DIRECT) {
                    $directCount++;
                }
            }

            $commissionNotes = 'No eligible affiliate commission for this order.';

            if ($created > 0 && $directCount > 0) {
                $commissionNotes = 'Commission records generated from referral chain (direct + indirect).';
            } elseif ($created > 0) {
                $commissionNotes = 'Commission records generated from indirect upline chain.';
            }

            $order->forceFill([
                'commission_status' => $created > 0 ? 'pending' : 'not_applicable',
                'commission_notes' => $commissionNotes,
                'commission_synced_at' => now(),
            ])->save();
        });

        MerOrderLog::log((int) $order->getKey(), 'commission_synced', 'success', 'Affiliate commission sync completed', [
            'order_code' => $order->order_code,
            'created_records' => $created,
            'direct_records' => $directCount,
            'anchor_source' => $anchorSource,
            'anchor_customer_id' => (int) $anchor->getKey(),
            'buyer_was_auto_activated' => $buyerWasAutoActivated,
        ]);
    }

    public function buildOrderCommissionTrace(MerOrder $order): array
    {
        $order = $this->syncOrderAffiliateMapping($order);

        $order->loadMissing([
            'customer:id,first_name,last_name,email,referral_code,affiliate_status,role,parent_id,path',
            'affiliateReferrer:id,first_name,last_name,email,referral_code,affiliate_status,role,parent_id,path',
            'affiliateLink:id,name,short_code,referral_code,customer_id',
            'commissions.beneficiary:id,first_name,last_name,email,referral_code,affiliate_status,role',
            'commissions.buyer:id,first_name,last_name,email,referral_code,affiliate_status,role',
        ]);

        $maxLevels = $this->maxCommissionLevels();
        $rates = MerAffiliateCommissionRate::query()
            ->where('level', '<=', $maxLevels)
            ->orderBy('level')
            ->get()
            ->keyBy('level');

        $context = $this->resolveCommissionContext($order, false);
        /** @var MerCustomer|null $anchor */
        $anchor = $context['anchor'];
        $buyerForMinimumGate = $order->customer instanceof MerCustomer ? $order->customer : null;
        $rawMeetsMinimumOrderAmount = $this->orderMeetsCommissionMinimumAmount($order);
        $minimumOrderWaiverReason = $this->resolveMinimumOrderWaiverReason($order, $buyerForMinimumGate);
        $passesMinimumOrderGate = $rawMeetsMinimumOrderAmount || $minimumOrderWaiverReason !== null;
        $minimumOrderWaived = $minimumOrderWaiverReason !== null;
        $flow = $this->buildCommissionFlow($order, $maxLevels, $anchor);
        $beneficiaries = MerCustomer::query()
            ->whereIn('id', $flow->pluck('beneficiary_id')->unique()->values()->all())
            ->get()
            ->keyBy('id');

        $existingCommissions = MerAffiliateCommission::query()
            ->where('order_id', $order->getKey())
            ->with(['beneficiary:id,first_name,last_name,email,referral_code', 'buyer:id,first_name,last_name,email,referral_code'])
            ->get();

        $supportsCommissionType = $this->supportsCommissionTypeColumn();
        $existingByKey = $existingCommissions->keyBy(function (MerAffiliateCommission $commission) use ($supportsCommissionType): string {
            $base = sprintf('%s:%s', (int) $commission->level_distance, (int) $commission->beneficiary_id);

            if (! $supportsCommissionType) {
                return $base;
            }

            return sprintf('%s:%s', $base, (string) ($commission->commission_type ?: self::COMMISSION_TYPE_INDIRECT));
        });

        $baseAmount = round((float) $order->total, 2);
        $rows = [];
        $expectedDirect = 0.0;
        $expectedIndirect = 0.0;

        foreach ($flow as $item) {
            $level = (int) $item['level_distance'];
            $rate = $rates->get($level);
            $isRateActive = $rate && (bool) $rate->is_active;
            $configuredPercentage = $isRateActive ? (float) $rate->percentage : 0.0;

            $beneficiary = $beneficiaries->get((int) $item['beneficiary_id']);
            $isEligibleBeneficiary = $beneficiary instanceof MerCustomer && $this->canUseAffiliateFeatures($beneficiary);
            $expectedAmount = $isEligibleBeneficiary
                ? round($baseAmount * ($configuredPercentage / 100), 2)
                : 0.0;

            if ($item['commission_type'] === self::COMMISSION_TYPE_DIRECT) {
                $expectedDirect += $expectedAmount;
            } else {
                $expectedIndirect += $expectedAmount;
            }

            $lookupKey = $supportsCommissionType
                ? sprintf('%s:%s:%s', $level, (int) $item['beneficiary_id'], $item['commission_type'])
                : sprintf('%s:%s', $level, (int) $item['beneficiary_id']);

            $existing = $existingByKey->get($lookupKey);

            if (! $existing) {
                $existing = $existingCommissions->first(function (MerAffiliateCommission $commission) use ($level, $item): bool {
                    return (int) $commission->level_distance === $level
                        && (int) $commission->beneficiary_id === (int) $item['beneficiary_id'];
                });
            }

            $rows[] = [
                'level_distance' => $level,
                'rate_level' => $rate ? (int) $rate->level : $level,
                'rate_is_active' => $isRateActive,
                'commission_type' => (string) $item['commission_type'],
                'configured_percentage' => $configuredPercentage,
                'expected_amount' => $expectedAmount,
                'eligible_beneficiary' => $isEligibleBeneficiary,
                'beneficiary' => $beneficiary ? [
                    'id' => (int) $beneficiary->id,
                    'full_name' => (string) ($beneficiary->full_name ?: ''),
                    'email' => (string) ($beneficiary->email ?: ''),
                    'referral_code' => (string) ($beneficiary->referral_code ?: ''),
                    'affiliate_status' => (string) ($beneficiary->affiliate_status ?: ''),
                ] : null,
                'commission_record' => $existing ? [
                    'id' => (int) $existing->id,
                    'status' => (string) $existing->status,
                    'commission_amount' => (float) $existing->commission_amount,
                    'percentage' => (float) $existing->percentage,
                    'approved_at' => $existing->approved_at?->toIso8601String(),
                    'canceled_at' => $existing->canceled_at?->toIso8601String(),
                    'created_at' => $existing->created_at?->toIso8601String(),
                ] : null,
            ];
        }

        return [
            'order' => [
                'id' => (int) $order->id,
                'order_code' => (string) $order->order_code,
                'total' => (float) $order->total,
                'status' => (string) $order->status,
                'payment_status' => (string) $order->payment_status,
                'commission_status' => (string) $order->commission_status,
                'commission_notes' => (string) ($order->commission_notes ?: ''),
                'commission_synced_at' => $order->commission_synced_at?->toIso8601String(),
                'referral_code' => (string) ($order->referral_code ?: ''),
            ],
            'eligibility' => [
                'requires_status_completed_and_paid' => true,
                'is_status_completed_and_paid' => $this->shouldProcessOrderCommission($order),
                'requires_buyer_active_affiliate' => false,
                'is_buyer_active_affiliate' => (bool) ($context['buyer_is_active_affiliate'] ?? false),
                'buyer_role' => (string) ($context['buyer_role'] ?? ''),
                'buyer_has_affiliate_role' => (bool) ($context['buyer_has_affiliate_role'] ?? false),
                'buyer_can_auto_activate' => (bool) ($context['buyer_can_auto_activate'] ?? false),
                'buyer_was_auto_activated' => false,
                'commission_context_locked_to_referrer' => (bool) ($context['commission_context_locked_to_referrer'] ?? false),
                'requires_buyer_affiliate_or_auto_activation' => true,
                'commission_anchor_source' => (string) ($context['anchor_source'] ?? 'none'),
                'commission_anchor_customer_id' => $anchor ? (int) $anchor->getKey() : null,
                'minimum_order_amount_for_commission' => $this->minimumOrderAmountForCommission(),
                'meets_minimum_order_amount' => $passesMinimumOrderGate,
                'meets_base_minimum_order_amount' => $rawMeetsMinimumOrderAmount,
                'minimum_order_amount_waived' => $minimumOrderWaived,
                'minimum_order_amount_waiver_reason' => $minimumOrderWaiverReason,
                'minimum_order_amount_waived_by_admin_approval' => $minimumOrderWaiverReason === 'admin_approved',
                'buyer_has_admin_minimum_bypass' => (bool) ($buyerForMinimumGate?->commission_minimum_bypass_by_admin ?? false),
                'buyer_admin_minimum_bypass_effective_at' => $buyerForMinimumGate?->commission_minimum_bypass_at?->toIso8601String(),
                'has_referral_chain' => $flow->isNotEmpty(),
                'is_commission_eligible' => $this->shouldProcessOrderCommission($order)
                    && $passesMinimumOrderGate
                    && $flow->isNotEmpty(),
            ],
            'flow' => $rows,
            'totals' => [
                'expected_direct' => round($expectedDirect, 2),
                'expected_indirect' => round($expectedIndirect, 2),
                'expected_overall' => round($expectedDirect + $expectedIndirect, 2),
                'created_overall' => (float) $existingCommissions->sum('commission_amount'),
                'created_pending' => (float) $existingCommissions->where('status', 'pending')->sum('commission_amount'),
                'created_approved' => (float) $existingCommissions->where('status', 'approved')->sum('commission_amount'),
                'created_canceled' => (float) $existingCommissions->where('status', 'canceled')->sum('commission_amount'),
                'created_records' => $existingCommissions->count(),
            ],
        ];
    }

    public function approveCommission(MerAffiliateCommission $commission): MerAffiliateCommission
    {
        if ($commission->status === 'approved') {
            return $commission->fresh(['beneficiary', 'buyer', 'order']);
        }

        if ($commission->status === 'canceled') {
            throw ValidationException::withMessages([
                'status' => ['Canceled commissions cannot be approved again.'],
            ]);
        }

        return DB::transaction(function () use ($commission): MerAffiliateCommission {
            $beneficiary = $commission->beneficiary()->lockForUpdate()->first();

            if (! $beneficiary) {
                throw ValidationException::withMessages([
                    'beneficiary_id' => ['Beneficiary customer not found.'],
                ]);
            }

            $beneficiary->decrement('commission_pending_balance', (float) $commission->commission_amount);
            $beneficiary->increment('commission_balance', (float) $commission->commission_amount);
            $beneficiary->increment('lifetime_commission_earned', (float) $commission->commission_amount);

            $commission->forceFill([
                'status' => 'approved',
                'approved_at' => now(),
                'canceled_at' => null,
            ])->save();

            if ($commission->order) {
                $commission->order->forceFill([
                    'commission_status' => 'approved',
                    'commission_notes' => 'Commission approved by admin.',
                ])->save();
            }

            return $commission->fresh(['beneficiary', 'buyer', 'order']);
        });
    }

    public function cancelCommission(MerAffiliateCommission $commission, ?string $note = null): MerAffiliateCommission
    {
        if ($commission->status === 'canceled') {
            return $commission->fresh(['beneficiary', 'buyer', 'order']);
        }

        return DB::transaction(function () use ($commission, $note): MerAffiliateCommission {
            $beneficiary = $commission->beneficiary()->lockForUpdate()->first();

            if ($beneficiary) {
                if ($commission->status === 'pending') {
                    $beneficiary->decrement('commission_pending_balance', (float) $commission->commission_amount);
                }

                if ($commission->status === 'approved') {
                    $beneficiary->decrement('commission_balance', (float) $commission->commission_amount);
                    $beneficiary->decrement('lifetime_commission_earned', (float) $commission->commission_amount);
                }
            }

            $commission->forceFill([
                'status' => 'canceled',
                'notes' => $note ?: $commission->notes,
                'canceled_at' => now(),
            ])->save();

            if ($commission->order) {
                $commission->order->forceFill([
                    'commission_status' => 'canceled',
                    'commission_notes' => $note ?: 'Commission canceled.',
                ])->save();
            }

            return $commission->fresh(['beneficiary', 'buyer', 'order']);
        });
    }

    public function cancelCommissionsForOrder(MerOrder $order, ?string $note = null): void
    {
        $order->loadMissing('commissions');

        foreach ($order->commissions()->where('status', '!=', 'canceled')->get() as $commission) {
            $this->cancelCommission($commission, $note ?: 'Order was canceled or refunded.');
        }

        $order->forceFill([
            'commission_status' => $order->commissions()->exists() ? 'canceled' : 'not_applicable',
            'commission_notes' => $note ?: 'Order was canceled or refunded. Commissions were canceled.',
        ])->save();
    }

    public function createPayout(MerCustomer $customer, array $payload): MerAffiliatePayout
    {
        $customer->refresh();
        $amount = round((float) Arr::get($payload, 'amount', 0), 2);

        if (! $this->canUseAffiliateFeatures($customer)) {
            throw ValidationException::withMessages([
                'customer_id' => ['Affiliate features are not active for this account.'],
            ]);
        }

        if ($amount <= 0) {
            throw ValidationException::withMessages([
                'amount' => ['Amount must be greater than zero.'],
            ]);
        }

        if ($amount > (float) $customer->commission_balance) {
            throw ValidationException::withMessages([
                'amount' => ['Requested amount exceeds available affiliate balance.'],
            ]);
        }

        if (! $customer->bank_name || ! $customer->bank_account_number || ! $customer->bank_account_holder) {
            throw ValidationException::withMessages([
                'bank_account' => ['Bank account information is required before requesting a payout.'],
            ]);
        }

        $minimum = (float) Arr::get($this->getProgramSettings(), 'minimum_payout_amount', 0);

        if ($minimum > 0 && $amount < $minimum) {
            throw ValidationException::withMessages([
                'amount' => ['Requested amount is lower than the configured minimum payout amount.'],
            ]);
        }

        return MerAffiliatePayout::query()->create([
            'customer_id' => $customer->getKey(),
            'amount' => $amount,
            'payment_method' => Arr::get($payload, 'payment_method', 'bank_transfer'),
            'account_snapshot' => [
                'bank_name' => $customer->bank_name,
                'bank_account_number' => $customer->bank_account_number,
                'bank_account_holder' => $customer->bank_account_holder,
            ],
            'status' => 'pending',
            'note' => Arr::get($payload, 'note'),
        ]);
    }

    public function updatePayoutStatus(MerAffiliatePayout $payout, string $status, ?string $note = null): MerAffiliatePayout
    {
        if (! in_array($status, ['pending', 'approved', 'paid', 'rejected'], true)) {
            throw ValidationException::withMessages([
                'status' => ['Unsupported payout status.'],
            ]);
        }

        return DB::transaction(function () use ($payout, $status, $note): MerAffiliatePayout {
            $customer = $payout->customer()->lockForUpdate()->first();

            if (! $customer) {
                throw ValidationException::withMessages([
                    'customer_id' => ['Payout customer not found.'],
                ]);
            }

            if ($payout->status === 'paid' && $status !== 'paid') {
                throw ValidationException::withMessages([
                    'status' => ['Paid payouts cannot be reverted from the current workflow.'],
                ]);
            }

            if ($status === 'paid' && $payout->status !== 'paid') {
                if ((float) $payout->amount > (float) $customer->commission_balance) {
                    throw ValidationException::withMessages([
                        'amount' => ['Customer does not have enough approved affiliate balance.'],
                    ]);
                }

                $customer->decrement('commission_balance', (float) $payout->amount);
                $customer->increment('total_payout_amount', (float) $payout->amount);
            }

            $payout->forceFill([
                'status' => $status,
                'note' => $note ?: $payout->note,
                'reviewed_by' => auth()->id(),
                'reviewed_at' => now(),
                'paid_at' => $status === 'paid' ? now() : null,
            ])->save();

            return $payout->fresh('customer');
        });
    }

    public function getProgramSettings(): array
    {
        $defaults = [
            'max_levels' => self::DEFAULT_MAX_LEVELS,
            'minimum_payout_amount' => 200000,
            'minimum_order_amount_for_commission' => self::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION,
            'estimated_margin_percentage' => 35,
            'default_destination_url' => url('/'),
            'allow_customer_application' => true,
        ];

        $stored = MerAffiliateSetting::get('program', []);

        if (! is_array($stored)) {
            $stored = [];
        }

        return array_merge($defaults, $stored);
    }

    public function setProgramSettings(array $settings): array
    {
        $payload = [
            'max_levels' => min(self::DEFAULT_MAX_LEVELS, max(1, (int) Arr::get($settings, 'max_levels', self::DEFAULT_MAX_LEVELS))),
            'minimum_payout_amount' => round((float) Arr::get($settings, 'minimum_payout_amount', 0), 2),
            'minimum_order_amount_for_commission' => max(
                self::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION,
                round((float) Arr::get($settings, 'minimum_order_amount_for_commission', self::DEFAULT_MINIMUM_ORDER_AMOUNT_FOR_COMMISSION), 2)
            ),
            'estimated_margin_percentage' => round((float) Arr::get($settings, 'estimated_margin_percentage', 0), 2),
            'default_destination_url' => (string) Arr::get($settings, 'default_destination_url', url('/')),
            'allow_customer_application' => (bool) Arr::get($settings, 'allow_customer_application', true),
        ];

        MerAffiliateSetting::set('program', $payload, 'Core affiliate program settings');

        return $payload;
    }

    public function simulateCommissionBreakdown(
        float $orderAmount,
        ?MerCustomer $startCustomer = null,
        bool $directAtLevelOne = true
    ): array {
        $baseAmount = round(max(0, $orderAmount), 2);
        $maxLevels = $this->maxCommissionLevels();
        $rates = MerAffiliateCommissionRate::query()
            ->where('level', '<=', $maxLevels)
            ->orderBy('level')
            ->get()
            ->keyBy('level');

        if (! $startCustomer) {
            $startCustomer = MerCustomer::query()
                ->where('affiliate_status', 'active')
                ->whereIn('role', ['affiliate', 'admin'])
                ->orderBy('id')
                ->first();
        }

        if (! $startCustomer) {
            return [
                'base_amount' => $baseAmount,
                'start_customer' => null,
                'rows' => [],
                'totals' => [
                    'direct' => 0.0,
                    'indirect' => 0.0,
                    'overall' => 0.0,
                ],
            ];
        }

        $uplineIds = array_slice($this->buildUplineCustomerIds($startCustomer), 0, $maxLevels);
        $customers = MerCustomer::query()
            ->whereIn('id', $uplineIds)
            ->get()
            ->keyBy('id');

        $rows = [];
        $directTotal = 0.0;
        $indirectTotal = 0.0;

        foreach ($uplineIds as $index => $customerId) {
            $level = $index + 1;
            $rate = $rates->get($level);

            if (! $rate || ! (bool) $rate->is_active) {
                continue;
            }

            $beneficiary = $customers->get($customerId);
            $commissionType = $directAtLevelOne && $level === 1
                ? self::COMMISSION_TYPE_DIRECT
                : self::COMMISSION_TYPE_INDIRECT;
            $eligible = $beneficiary instanceof MerCustomer && $this->canUseAffiliateFeatures($beneficiary);
            $amount = $eligible ? round($baseAmount * ((float) $rate->percentage / 100), 2) : 0.0;

            if ($commissionType === self::COMMISSION_TYPE_DIRECT) {
                $directTotal += $amount;
            } else {
                $indirectTotal += $amount;
            }

            $rows[] = [
                'level_distance' => $level,
                'commission_type' => $commissionType,
                'percentage' => (float) $rate->percentage,
                'commission_amount' => $amount,
                'eligible' => $eligible,
                'beneficiary' => $beneficiary ? [
                    'id' => (int) $beneficiary->id,
                    'full_name' => (string) ($beneficiary->full_name ?: ''),
                    'email' => (string) ($beneficiary->email ?: ''),
                    'referral_code' => (string) ($beneficiary->referral_code ?: ''),
                ] : null,
            ];
        }

        return [
            'base_amount' => $baseAmount,
            'start_customer' => [
                'id' => (int) $startCustomer->id,
                'full_name' => (string) ($startCustomer->full_name ?: ''),
                'email' => (string) ($startCustomer->email ?: ''),
                'referral_code' => (string) ($startCustomer->referral_code ?: ''),
            ],
            'rows' => $rows,
            'totals' => [
                'direct' => round($directTotal, 2),
                'indirect' => round($indirectTotal, 2),
                'overall' => round($directTotal + $indirectTotal, 2),
            ],
        ];
    }

    public function downlineQuery(MerCustomer $customer): Builder
    {
        return MerCustomer::query()
            ->where('path', 'like', '%|' . $customer->getKey() . '|%')
            ->where('id', '!=', $customer->getKey());
    }

    public function parsePathSegments(?string $path): array
    {
        if (! $path) {
            return [];
        }

        preg_match_all('/\d+/', $path, $matches);

        return array_values(array_map('intval', $matches[0] ?? []));
    }

    protected function buildCommissionFlow(MerOrder $order, int $maxLevels, ?MerCustomer $startOverride = null): Collection
    {
        $start = $startOverride ?: $this->resolveCommissionStartCustomer($order);

        if (! $start) {
            return collect();
        }

        $uplineIds = $this->buildUplineCustomerIds($start);
        $customers = MerCustomer::query()
            ->whereIn('id', $uplineIds)
            ->get()
            ->keyBy('id');

        $rows = [];
        $compressedLevel = 1;

        foreach ($uplineIds as $beneficiaryId) {
            if ($compressedLevel > $maxLevels) {
                break;
            }

            $beneficiary = $customers->get((int) $beneficiaryId);

            if (! $beneficiary || ! $this->canUseAffiliateFeatures($beneficiary)) {
                continue;
            }

            $rows[] = [
                'beneficiary_id' => (int) $beneficiaryId,
                'level_distance' => $compressedLevel,
                'commission_type' => $compressedLevel === 1
                    ? self::COMMISSION_TYPE_DIRECT
                    : self::COMMISSION_TYPE_INDIRECT,
            ];

            $compressedLevel++;
        }

        return collect($rows);
    }

    protected function resolveCommissionStartCustomer(MerOrder $order): ?MerCustomer
    {
        $context = $this->resolveCommissionContext($order, false);

        return $context['anchor'] instanceof MerCustomer
            ? $context['anchor']
            : null;
    }

    protected function buildUplineCustomerIds(MerCustomer $start): array
    {
        $ids = [(int) $start->getKey()];

        foreach (array_reverse($this->parsePathSegments((string) $start->path)) as $ancestorId) {
            $ancestorId = (int) $ancestorId;

            if ($ancestorId > 0 && ! in_array($ancestorId, $ids, true)) {
                $ids[] = $ancestorId;
            }
        }

        return $ids;
    }

    protected function supportsCommissionTypeColumn(): bool
    {
        static $supportsColumn;

        if ($supportsColumn !== null) {
            return $supportsColumn;
        }

        return $supportsColumn = Schema::hasColumn('mer_affiliate_commissions', 'commission_type');
    }

    protected function generateUniqueShortCode(): string
    {
        do {
            $code = strtoupper(Str::random(12));
        } while (MerAffiliateLink::query()->where('short_code', $code)->exists());

        return $code;
    }

    protected function resolveAffiliateLinkByCode(?string $code, ?int $customerId = null): ?MerAffiliateLink
    {
        $referralCode = $this->normalizeReferralCode($code);

        if (! $referralCode) {
            return null;
        }

        $query = MerAffiliateLink::query()
            ->where(function (Builder $builder) use ($referralCode): void {
                $builder
                    ->where('short_code', $referralCode)
                    ->orWhere('referral_code', $referralCode);
            })
            ->orderByDesc('is_active')
            ->orderBy('id');

        if ($customerId && $customerId > 0) {
            $query->where('customer_id', $customerId);
        }

        return $query->first();
    }

    protected function normalizeReferralCode(?string $code): ?string
    {
        $code = strtoupper(trim((string) $code));

        return $code !== '' ? $code : null;
    }

    protected function isCustomerAccountActive(?MerCustomer $customer): bool
    {
        return $customer instanceof MerCustomer
            && strtolower(trim((string) $customer->status)) === 'active';
    }

    protected function hasAffiliateRole(?MerCustomer $customer): bool
    {
        if (! $customer instanceof MerCustomer) {
            return false;
        }

        return in_array(
            strtolower(trim((string) $customer->role)),
            ['affiliate', 'admin'],
            true
        );
    }

    protected function isActiveAffiliateCustomer(?MerCustomer $customer): bool
    {
        return $customer instanceof MerCustomer
            && $this->canUseAffiliateFeatures($customer);
    }

    protected function resolveMinimumGateOrderReferenceTime(MerOrder $order): ?CarbonInterface
    {
        foreach ([
            $order->created_at,
            $order->confirmed_at,
            $order->completed_at,
            $order->updated_at,
        ] as $candidate) {
            if ($candidate instanceof CarbonInterface) {
                return $candidate;
            }
        }

        return null;
    }

    protected function canBuyerBeAutoActivatedFromOrder(?MerCustomer $buyer, MerOrder $order): bool
    {
        if (! $buyer instanceof MerCustomer) {
            return false;
        }

        if (! $this->isCustomerAccountActive($buyer)) {
            return false;
        }

        $role = strtolower(trim((string) $buyer->role));

        if ($role !== '' && $role !== 'customer') {
            return false;
        }

        return $this->shouldProcessOrderCommission($order)
            && $this->orderMeetsCommissionMinimumAmount($order);
    }

    protected function activateBuyerFromQualifyingOrder(MerCustomer $buyer, MerOrder $order): MerCustomer
    {
        $buyer = $this->ensureReferralCode($buyer);

        $buyer->forceFill([
            'role' => 'affiliate',
            'affiliate_status' => 'active',
            'affiliate_requested_at' => $buyer->affiliate_requested_at ?: now(),
            'affiliate_approved_at' => $buyer->affiliate_approved_at ?: now(),
            'affiliate_rejected_at' => null,
            'affiliate_note' => sprintf(
                'Auto-activated after qualifying order %s (%.0f).',
                (string) $order->order_code,
                (float) $order->total
            ),
        ])->save();

        $this->syncCustomerLinkActivation($buyer);

        MerCustomerActivityLog::log(
            'affiliate_auto_activated',
            (int) $buyer->getKey(),
            'Customer auto-activated to affiliate from qualifying order',
            [
                'order_id' => (int) $order->getKey(),
                'order_code' => (string) $order->order_code,
                'order_total' => (float) $order->total,
            ]
        );

        return $buyer->fresh();
    }

    protected function resolveCommissionReferrer(MerOrder $order, ?MerCustomer $buyer = null): ?MerCustomer
    {
        $buyerId = $buyer?->getKey() ? (int) $buyer->getKey() : null;

        if ($order->affiliate_referrer_id) {
            $referrer = $order->affiliateReferrer instanceof MerCustomer
                ? $order->affiliateReferrer
                : MerCustomer::query()->find((int) $order->affiliate_referrer_id);

            if ($referrer && (! $buyerId || (int) $referrer->getKey() !== $buyerId)) {
                return $referrer;
            }
        }

        $referralCodeReferrer = $this->resolveReferrer($order->referral_code);

        if ($referralCodeReferrer && (! $buyerId || (int) $referralCodeReferrer->getKey() !== $buyerId)) {
            return $referralCodeReferrer;
        }

        if ($buyer && $buyer->parent_id) {
            $parent = MerCustomer::query()->find((int) $buyer->parent_id);

            if ($parent && (! $buyerId || (int) $parent->getKey() !== $buyerId)) {
                return $parent;
            }
        }

        if ($buyer) {
            $segments = array_reverse($this->parsePathSegments((string) $buyer->path));
            $fallbackParentId = $segments[0] ?? null;

            if ($fallbackParentId) {
                $parent = MerCustomer::query()->find((int) $fallbackParentId);

                if ($parent && (! $buyerId || (int) $parent->getKey() !== $buyerId)) {
                    return $parent;
                }
            }
        }

        return null;
    }

    protected function resolveCommissionContext(MerOrder $order, bool $allowAutoActivation): array
    {
        $order = $this->syncOrderAffiliateMapping($order);
        $order->loadMissing(['customer', 'affiliateReferrer', 'affiliateLink']);
        $metadata = is_array($order->metadata) ? $order->metadata : [];
        $contextMetadata = Arr::get($metadata, 'commission_context', []);

        if (! is_array($contextMetadata)) {
            $contextMetadata = [];
        }

        $commissionContextLockedToReferrer = (bool) Arr::get($contextMetadata, 'buyer_was_customer', false);

        $buyer = $order->customer instanceof MerCustomer ? $order->customer : null;
        $buyerRole = strtolower(trim((string) ($buyer?->role ?? '')));
        $buyerHasAffiliateRole = $this->hasAffiliateRole($buyer);
        $buyerIsActiveAffiliate = $this->isActiveAffiliateCustomer($buyer);
        $buyerCanAutoActivate = $this->canBuyerBeAutoActivatedFromOrder($buyer, $order);
        $buyerWasAutoActivated = false;

        if ($allowAutoActivation && $buyerCanAutoActivate && $buyer instanceof MerCustomer) {
            $buyer = $this->activateBuyerFromQualifyingOrder($buyer, $order);
            $buyerWasAutoActivated = true;
            $buyerHasAffiliateRole = $this->hasAffiliateRole($buyer);
            $buyerIsActiveAffiliate = $this->isActiveAffiliateCustomer($buyer);
            $commissionContextLockedToReferrer = true;

            Arr::set($metadata, 'commission_context', array_merge($contextMetadata, [
                'buyer_was_customer' => true,
                'buyer_role_at_first_sync' => $buyerRole !== '' ? $buyerRole : 'customer',
                'buyer_auto_activated_at' => now()->toIso8601String(),
            ]));

            $order->forceFill([
                'metadata' => $metadata,
            ])->save();
        }

        $anchor = null;
        $anchorSource = 'none';
        $useReferrerAsDirect = $buyerCanAutoActivate || $commissionContextLockedToReferrer;

        if (! $useReferrerAsDirect && $buyerIsActiveAffiliate) {
            $anchor = $buyer;
            $anchorSource = 'buyer';
        } elseif ($useReferrerAsDirect) {
            $referrer = $this->resolveCommissionReferrer($order, $buyer);

            if ($referrer && $this->canUseAffiliateFeatures($referrer)) {
                $anchor = $referrer;
                $anchorSource = 'referrer';
            }
        }

        return [
            'buyer' => $buyer,
            'buyer_role' => $buyerRole,
            'buyer_has_affiliate_role' => $buyerHasAffiliateRole,
            'buyer_is_active_affiliate' => $buyerIsActiveAffiliate,
            'buyer_can_auto_activate' => $buyerCanAutoActivate,
            'buyer_was_auto_activated' => $buyerWasAutoActivated,
            'commission_context_locked_to_referrer' => $commissionContextLockedToReferrer,
            'anchor' => $anchor,
            'anchor_source' => $anchorSource,
        ];
    }

    protected function maxCommissionLevels(): int
    {
        return min(
            self::DEFAULT_MAX_LEVELS,
            max(1, (int) Arr::get($this->getProgramSettings(), 'max_levels', self::DEFAULT_MAX_LEVELS))
        );
    }

    protected function markOrderAsNotApplicable(MerOrder $order, string $note): void
    {
        $order->forceFill([
            'commission_status' => 'not_applicable',
            'commission_notes' => $note,
            'commission_synced_at' => now(),
        ])->save();
    }
}
