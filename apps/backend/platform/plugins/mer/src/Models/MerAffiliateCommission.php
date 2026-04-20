<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerAffiliateCommission extends BaseModel
{
    protected $table = 'mer_affiliate_commissions';

    protected $fillable = [
        'order_id',
        'buyer_id',
        'beneficiary_id',
        'affiliate_link_id',
        'level_distance',
        'commission_type',
        'percentage',
        'base_amount',
        'commission_amount',
        'status',
        'notes',
        'approved_at',
        'canceled_at',
    ];

    protected $casts = [
        'level_distance' => 'integer',
        'percentage' => 'decimal:2',
        'base_amount' => 'decimal:2',
        'commission_amount' => 'decimal:2',
        'approved_at' => 'datetime',
        'canceled_at' => 'datetime',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(MerOrder::class, 'order_id');
    }

    public function buyer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'buyer_id');
    }

    public function beneficiary(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'beneficiary_id');
    }

    public function affiliateLink(): BelongsTo
    {
        return $this->belongsTo(MerAffiliateLink::class, 'affiliate_link_id');
    }
}
