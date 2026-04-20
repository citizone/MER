<?php

namespace Botble\Mer\Http\Resources;

use Botble\Mer\Models\MerCustomer;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerAffiliateApplicationResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var MerCustomer $customer */
        $customer = $this->resource;

        return [
            'id' => (int) $customer->id,
            'email' => $customer->email,
            'first_name' => $customer->first_name,
            'last_name' => $customer->last_name,
            'full_name' => $customer->full_name,
            'phone_number' => $customer->phone_number,
            'role' => $customer->role,
            'status' => $customer->status,
            'referral_code' => $customer->referral_code,
            'affiliate_status' => $customer->affiliate_status,
            'affiliate_status_label' => $customer->affiliate_status_label,
            'affiliate_note' => $customer->affiliate_note,
            'parent_id' => $customer->parent_id ? (int) $customer->parent_id : null,
            'commission_pending_balance' => (float) $customer->commission_pending_balance,
            'commission_balance' => (float) $customer->commission_balance,
            'lifetime_commission_earned' => (float) $customer->lifetime_commission_earned,
            'total_payout_amount' => (float) $customer->total_payout_amount,
            'affiliate_requested_at' => $customer->affiliate_requested_at?->toIso8601String(),
            'affiliate_approved_at' => $customer->affiliate_approved_at?->toIso8601String(),
            'affiliate_rejected_at' => $customer->affiliate_rejected_at?->toIso8601String(),
        ];
    }
}
