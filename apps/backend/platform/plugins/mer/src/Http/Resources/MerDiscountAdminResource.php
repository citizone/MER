<?php

namespace Botble\Mer\Http\Resources;

use Botble\Ecommerce\Models\Discount;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MerDiscountAdminResource extends JsonResource
{
    public function toArray(Request $request): array
    {
        /** @var Discount $discount */
        $discount = $this->resource;

        $quantity = $discount->quantity !== null ? (int) $discount->quantity : null;
        $totalUsed = (int) ($discount->total_used ?? 0);
        $leftQuantity = $quantity === null ? null : max($quantity - $totalUsed, 0);
        $isExpired = $discount->end_date ? $discount->end_date->isPast() : false;
        $isStarted = $discount->start_date ? $discount->start_date->lessThanOrEqualTo(now()) : true;
        $hasStock = $quantity === null || $leftQuantity > 0;
        $isActive = $isStarted && ! $isExpired && $hasStock;

        return [
            'id' => (int) $discount->id,
            'title' => (string) ($discount->title ?? ''),
            'code' => (string) ($discount->code ?? ''),
            'type' => (string) ($discount->type ?? 'coupon'),
            'type_option' => (string) ($discount->type_option ?? ''),
            'target' => (string) ($discount->target ?? ''),
            'value' => (float) ($discount->value ?? 0),
            'quantity' => $quantity,
            'total_used' => $totalUsed,
            'left_quantity' => $leftQuantity,
            'is_active' => $isActive,
            'is_expired' => $isExpired,
            'start_date' => $discount->start_date?->toIso8601String(),
            'end_date' => $discount->end_date?->toIso8601String(),
            'can_use_with_promotion' => (bool) ($discount->can_use_with_promotion ?? false),
            'can_use_with_flash_sale' => (bool) ($discount->can_use_with_flash_sale ?? false),
            'min_order_price' => $discount->min_order_price !== null ? (float) $discount->min_order_price : null,
            'discount_on' => (string) ($discount->discount_on ?? ''),
            'product_quantity' => $discount->product_quantity !== null ? (int) $discount->product_quantity : null,
            'apply_via_url' => (bool) ($discount->apply_via_url ?? false),
            'display_at_checkout' => (bool) ($discount->display_at_checkout ?? false),
            'description' => (string) ($discount->description ?? ''),
            'created_at' => $discount->created_at?->toIso8601String(),
            'updated_at' => $discount->updated_at?->toIso8601String(),
        ];
    }
}
