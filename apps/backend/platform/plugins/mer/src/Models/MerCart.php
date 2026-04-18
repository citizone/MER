<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerCart extends BaseModel
{
    protected $table = 'mer_carts';

    protected $fillable = [
        'user_id',
        'guest_token',
        'coupon_code',
    ];

    public function user(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'user_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(MerCartItem::class, 'cart_id');
    }
}
