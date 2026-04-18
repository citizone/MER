<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerCartItem extends BaseModel
{
    protected $table = 'mer_cart_items';

    protected $fillable = [
        'cart_id',
        'product_id',
        'quantity',
    ];

    protected $casts = [
        'quantity' => 'integer',
    ];

    public function cart(): BelongsTo
    {
        return $this->belongsTo(MerCart::class, 'cart_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(MerProduct::class, 'product_id');
    }
}
