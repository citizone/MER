<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerAffiliatePayout extends BaseModel
{
    protected $table = 'mer_affiliate_payouts';

    protected $fillable = [
        'customer_id',
        'amount',
        'payment_method',
        'account_snapshot',
        'status',
        'note',
        'reviewed_by',
        'reviewed_at',
        'paid_at',
    ];

    protected $casts = [
        'amount' => 'decimal:2',
        'account_snapshot' => 'array',
        'reviewed_at' => 'datetime',
        'paid_at' => 'datetime',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'customer_id');
    }
}
