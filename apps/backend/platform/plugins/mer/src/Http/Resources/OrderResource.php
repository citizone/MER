<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class OrderResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'code' => $this->code,
            'customer' => [
                'id' => $this->user_id,
                'name' => $this->user?->name,
                'email' => $this->user?->email,
            ],
            'status' => $this->status,
            'amount' => (float) $this->amount,
            'tax_amount' => (float) $this->tax_amount,
            'shipping_amount' => (float) $this->shipping_amount,
            'discount_amount' => (float) $this->discount_amount,
            'products' => $this->products->map(fn($p) => [
                'id' => $p->id,
                'name' => $p->name,
                'qty' => $p->pivot->qty,
                'price' => (float) $p->pivot->price,
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
