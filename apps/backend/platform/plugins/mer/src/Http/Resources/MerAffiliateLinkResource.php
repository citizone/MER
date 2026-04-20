<?php

namespace Botble\Mer\Http\Resources;

use Botble\Mer\Models\MerAffiliateLink;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerAffiliateLinkResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var MerAffiliateLink $link */
        $link = $this->resource;

        return [
            'id' => (int) $link->id,
            'customer_id' => (int) $link->customer_id,
            'customer' => $link->customer ? [
                'id' => (int) $link->customer->id,
                'email' => $link->customer->email,
                'full_name' => $link->customer->full_name,
                'affiliate_status' => $link->customer->affiliate_status,
            ] : null,
            'name' => $link->name,
            'referral_code' => $link->referral_code,
            'slug' => $link->slug,
            'short_code' => $link->short_code,
            'destination_url' => $link->destination_url,
            'coupon_code' => $link->coupon_code,
            'is_active' => (bool) $link->is_active,
            'clicks' => (int) $link->clicks,
            'conversions' => (int) $link->conversions,
            'metadata' => $link->metadata,
            'last_clicked_at' => $link->last_clicked_at?->toIso8601String(),
            'created_at' => $link->created_at?->toIso8601String(),
            'updated_at' => $link->updated_at?->toIso8601String(),
        ];
    }
}
