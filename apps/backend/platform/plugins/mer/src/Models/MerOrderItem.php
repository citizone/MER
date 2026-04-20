<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerOrderItem extends BaseModel
{
    protected $table = 'mer_order_items';

    protected $fillable = [
        'order_id',
        'product_id',
        'product_name',
        'product_sku',
        'qty',
        'price',
        'sub_total',
        'metadata',
    ];

    protected $casts = [
        'metadata' => 'array',
        'price' => 'decimal:2',
        'sub_total' => 'decimal:2',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(MerOrder::class, 'order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(MerProduct::class, 'product_id');
    }
}
