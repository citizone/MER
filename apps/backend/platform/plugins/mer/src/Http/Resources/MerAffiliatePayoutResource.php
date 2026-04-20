<?php

namespace Botble\Mer\Http\Resources;

use Botble\Mer\Models\MerAffiliatePayout;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerAffiliatePayoutResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var MerAffiliatePayout $payout */
        $payout = $this->resource;

        return [
            'id' => (int) $payout->id,
            'customer' => $payout->customer ? [
                'id' => (int) $payout->customer->id,
                'email' => $payout->customer->email,
                'full_name' => $payout->customer->full_name,
                'commission_balance' => (float) $payout->customer->commission_balance,
            ] : null,
            'amount' => (float) $payout->amount,
            'payment_method' => $payout->payment_method,
            'account_snapshot' => $payout->account_snapshot,
            'status' => $payout->status,
            'note' => $payout->note,
            'reviewed_by' => $payout->reviewed_by,
            'reviewed_at' => $payout->reviewed_at?->toIso8601String(),
            'paid_at' => $payout->paid_at?->toIso8601String(),
            'created_at' => $payout->created_at?->toIso8601String(),
            'updated_at' => $payout->updated_at?->toIso8601String(),
        ];
    }
}
