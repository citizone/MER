<?php

namespace Botble\Mer\Http\Resources;

use Illuminate\Http\Resources\Json\JsonResource;

class ProductResource extends JsonResource
{
    public function toArray($request)
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'description' => $this->description,
            'price' => [
                'original' => (float) $this->price,
                'sale' => (float) $this->sale_price,
                'formatted' => format_price($this->price),
            ],
            'images' => [
                'thumbnail' => $this->image,
                'gallery' => $this->images ?? [],
            ],
            'stock' => [
                'quantity' => $this->quantity,
                'status' => $this->stock_status,
                'in_stock' => $this->quantity > 0,
            ],
            'category' => [
                'id' => $this->category_id,
                'name' => $this->category?->name,
                'slug' => $this->category?->slug,
            ],
            'brand' => $this->brand ? [
                'id' => $this->brand->id,
                'name' => $this->brand->name,
            ] : null,
            'tags' => $this->tags->map(fn($tag) => [
                'id' => $tag->id,
                'name' => $tag->name,
            ]),
            'created_at' => $this->created_at?->toIso8601String(),
            'updated_at' => $this->updated_at?->toIso8601String(),
        ];
    }
}
