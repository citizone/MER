<?php

namespace Botble\Mer\Http\Resources;

use Botble\Mer\Models\MerAffiliateCommission;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerAffiliateCommissionResource extends JsonResource
{
    public function __construct(
        mixed $resource,
        protected readonly string $resolvedCommissionType = '',
        protected readonly string $resolvedEffectiveReferralCode = ''
    ) {
        parent::__construct($resource);
    }

    public function toArray(Request $request): array
    {
        /** @var MerAffiliateCommission $commission */
        $commission = $this->resource;

        return [
            'id' => (int) $commission->id,
            'order' => $commission->order ? [
                'id' => (int) $commission->order->id,
                'order_code' => $commission->order->order_code,
                'total' => (float) $commission->order->total,
                'status' => $commission->order->status,
                'payment_status' => $commission->order->payment_status,
                'referral_code' => (string) ($commission->order->referral_code ?: ''),
                'effective_referral_code' => $this->resolvedEffectiveReferralCode,
                'affiliate_referrer_id' => $commission->order->affiliate_referrer_id ? (int) $commission->order->affiliate_referrer_id : null,
            ] : null,
            'buyer' => $commission->buyer ? [
                'id' => (int) $commission->buyer->id,
                'email' => $commission->buyer->email,
                'full_name' => $commission->buyer->full_name,
            ] : null,
            'beneficiary' => $commission->beneficiary ? [
                'id' => (int) $commission->beneficiary->id,
                'email' => $commission->beneficiary->email,
                'full_name' => $commission->beneficiary->full_name,
            ] : null,
            'affiliate_link' => $commission->affiliateLink ? [
                'id' => (int) $commission->affiliateLink->id,
                'name' => $commission->affiliateLink->name,
                'short_code' => $commission->affiliateLink->short_code,
            ] : null,
            'level_distance' => (int) $commission->level_distance,
            'commission_type' => $this->resolvedCommissionType,
            'percentage' => (float) $commission->percentage,
            'base_amount' => (float) $commission->base_amount,
            'commission_amount' => (float) $commission->commission_amount,
            'status' => $commission->status,
            'notes' => $commission->notes,
            'approved_at' => $commission->approved_at?->toIso8601String(),
            'canceled_at' => $commission->canceled_at?->toIso8601String(),
            'created_at' => $commission->created_at?->toIso8601String(),
            'updated_at' => $commission->updated_at?->toIso8601String(),
        ];
    }
}
