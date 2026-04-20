<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class MerOrderDetailResource extends JsonResource
{
    public function toArray($request): array
    {
        $affiliateLink = $this->relationLoaded('affiliateLink') ? $this->affiliateLink : null;
        $affiliateReferrer = $this->relationLoaded('affiliateReferrer') ? $this->affiliateReferrer : null;
        $effectiveReferralCode = $this->resolveEffectiveReferralCode($affiliateLink, $affiliateReferrer);

        return [
            'id' => (int) $this->id,
            'order_code' => $this->order_code,
            'customer_id' => $this->customer_id,
            'customer_name' => $this->customer_name,
            'customer_phone' => $this->customer_phone,
            'customer_email' => $this->customer_email,
            'status' => $this->status,
            'status_label' => $this->status_label,
            'payment_status' => $this->payment_status,
            'payment_status_label' => $this->payment_status_label,
            'created_at' => $this->created_at->toIso8601String(),
            'shipping_address_text' => $this->shipping_address,
            'shipping_method' => $this->shipping_method,
            'payment_method' => $this->payment_method,
            'coupon_code' => $this->coupon_code,
            'sub_total' => (float) $this->sub_total,
            'shipping_fee' => (float) $this->shipping_fee,
            'discount' => (float) $this->discount,
            'total' => (float) $this->total,
            'note' => $this->note,
            'shipping_address' => [
                'name' => $this->customer_name,
                'phone' => $this->customer_phone,
                'email' => $this->customer_email,
                'full_address' => $this->shipping_address,
                'method' => $this->shipping_method,
                'method_label' => $this->shipping_method_label,
            ],
            'items' => $this->items->map(fn($item) => [
                'product_name' => $item->product_name,
                'product_sku' => $item->product_sku,
                'qty' => $item->qty,
                'price' => (float) $item->price,
                'sub_total' => (float) $item->sub_total,
            ]),
            'summary' => [
                'sub_total' => (float) $this->sub_total,
                'shipping_fee' => (float) $this->shipping_fee,
                'discount' => (float) $this->discount,
                'total' => (float) $this->total,
                'discount_detail' => is_array($this->metadata) ? ($this->metadata['discount'] ?? null) : null,
            ],
            'payment_info' => [
                'method' => $this->payment_method,
                'is_paid' => $this->payment_status === 'paid',
            ],
            'affiliate' => [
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
                'commission_status' => $this->commission_status,
                'commission_status_label' => $this->commission_status_label,
                'commission_notes' => $this->commission_notes,
                'commission_synced_at' => $this->commission_synced_at?->toIso8601String(),
            ],
            'note' => $this->note,
            'confirmed_at' => $this->confirmed_at?->toIso8601String(),
            'completed_at' => $this->completed_at?->toIso8601String(),
            'canceled_at' => $this->canceled_at?->toIso8601String(),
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
