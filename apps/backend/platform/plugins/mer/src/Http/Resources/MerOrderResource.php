<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class MerOrderResource extends JsonResource
{
    public function toArray($request): array
    {
        $affiliateLink = $this->relationLoaded('affiliateLink') ? $this->affiliateLink : null;
        $affiliateReferrer = $this->relationLoaded('affiliateReferrer') ? $this->affiliateReferrer : null;
        $effectiveReferralCode = $this->resolveEffectiveReferralCode($affiliateLink, $affiliateReferrer);

        return [
            'id' => $this->id,
            'order_code' => $this->order_code,
            'customer' => [
                'id' => $this->customer_id,
                'name' => $this->customer_name,
                'phone' => $this->customer_phone,
                'email' => $this->customer_email,
            ],
            'shipping_address' => $this->shipping_address,
            'shipping_method' => $this->shipping_method,
            'shipping_method_label' => $this->shipping_method_label,
            'payment_method' => $this->payment_method,
            'coupon_code' => $this->coupon_code,
            'referral_code' => $this->referral_code,
            'effective_referral_code' => $effectiveReferralCode,
            'affiliate_referrer_id' => $this->affiliate_referrer_id,
            'affiliate_referrer' => $affiliateReferrer ? [
                'id' => (int) $affiliateReferrer->id,
                'full_name' => (string) ($affiliateReferrer->full_name ?: ''),
                'email' => (string) ($affiliateReferrer->email ?: ''),
                'referral_code' => (string) ($affiliateReferrer->referral_code ?: ''),
            ] : null,
            'affiliate_link_id' => $this->affiliate_link_id,
            'affiliate_link' => $affiliateLink ? [
                'id' => (int) $affiliateLink->id,
                'name' => (string) ($affiliateLink->name ?: ''),
                'short_code' => (string) ($affiliateLink->short_code ?: ''),
                'referral_code' => (string) ($affiliateLink->referral_code ?: ''),
            ] : null,
            'payment_status' => $this->payment_status,
            'payment_status_label' => $this->payment_status_label,
            'status' => $this->status,
            'status_label' => $this->status_label,
            'commission_status' => $this->commission_status,
            'commission_status_label' => $this->commission_status_label,
            'commission_notes' => $this->commission_notes,
            'sub_total' => (float) $this->sub_total,
            'shipping_fee' => (float) $this->shipping_fee,
            'discount' => (float) $this->discount,
            'total' => (float) $this->total,
            'discount_detail' => is_array($this->metadata) ? ($this->metadata['discount'] ?? null) : null,
            'item_count' => $this->items->count(),
            'note' => $this->note,
            'metadata' => $this->metadata,
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'canceled_at' => $this->canceled_at?->toIso8601String(),
            'commission_synced_at' => $this->commission_synced_at?->toIso8601String(),
            'created_at' => $this->created_at->toIso8601String(),
            'updated_at' => $this->updated_at->toIso8601String(),
        ];
    }

    protected function resolveEffectiveReferralCode($affiliateLink, $affiliateReferrer): ?string
    {
        $candidate = trim((string) $this->referral_code);

        if ($candidate !== '') {
            return strtoupper($candidate);
        }

        if ($affiliateLink) {
            $candidate = trim((string) ($affiliateLink->referral_code ?: $affiliateLink->short_code));

            if ($candidate !== '') {
                return strtoupper($candidate);
            }
        }

        if ($affiliateReferrer) {
            $candidate = trim((string) $affiliateReferrer->referral_code);

            if ($candidate !== '') {
                return strtoupper($candidate);
            }
        }

        return null;
    }
}
