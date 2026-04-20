<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\SoftDeletes;

class MerDiscount extends BaseModel
{
    use SoftDeletes;

    protected $table = 'mer_discounts';

    protected $fillable = [
        'title',
        'code',
        'type',
        'value',
        'quantity',
        'total_used',
        'start_date',
        'end_date',
        'can_use_with_promotion',
        'can_use_with_flash_sale',
        'type_option',
        'target',
        'min_order_price',
        'discount_on',
        'product_quantity',
        'apply_via_url',
        'display_at_checkout',
        'description',
    ];

    protected $casts = [
        'value' => 'decimal:2',
        'quantity' => 'integer',
        'total_used' => 'integer',
        'start_date' => 'datetime',
        'end_date' => 'datetime',
        'can_use_with_promotion' => 'boolean',
        'can_use_with_flash_sale' => 'boolean',
        'min_order_price' => 'decimal:2',
        'product_quantity' => 'integer',
        'apply_via_url' => 'boolean',
        'display_at_checkout' => 'boolean',
    ];
}
