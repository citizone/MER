<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerOrderItem extends BaseModel
{
    use HasMerExchangeScope;

    protected $table = 'mer_order_items';

    protected $fillable = [
        'exchange_id',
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
        'exchange_id' => 'integer',
        'metadata' => 'array',
        'price' => 'decimal:2',
        'sub_total' => 'decimal:2',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(MerOrder::class, 'order_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(MerProduct::class, 'product_id');
    }
}
