<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class ReviewResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'product' => [
                'id' => $this->product_id,
                'name' => $this->product?->name,
            ],
            'customer' => [
                'id' => $this->customer_id,
                'name' => $this->customer?->name,
            ],
            'star' => $this->star,
            'comment' => $this->comment,
            'status' => $this->status,
            'images' => $this->images ?? [],
            'created_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
