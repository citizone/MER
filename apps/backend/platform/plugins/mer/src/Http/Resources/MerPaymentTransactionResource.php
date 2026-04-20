<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class MerPaymentTransactionResource extends JsonResource
{
    public function toArray($request): array
    {
        return [
            'id' => $this->id,
            'order_code' => $this->order_code,
            'payment_method' => [
                'id' => $this->paymentMethod->id,
                'name' => $this->paymentMethod->name,
                'code' => $this->paymentMethod->code,
            ],
            'amount' => (float) $this->amount,
            'currency' => $this->currency,
            'status' => $this->status,
            'transaction_id' => $this->transaction_id,
            'bank_info' => $this->bank_info,
            'qr_info' => $this->qr_info,
            'metadata' => $this->metadata,
            'paid_at' => $this->paid_at?->toIso8601String(),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
