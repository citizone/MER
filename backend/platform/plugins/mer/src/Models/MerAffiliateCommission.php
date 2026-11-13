<?php

namespace Botble\Mer\Models;

use Botble\Ecommerce\Models\Customer;
use Botble\Ecommerce\Models\Order;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerAffiliateCommission extends Model
{
    protected $table = 'mer_affiliate_commissions';

    protected $fillable = [
        'tenant_id',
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
    ];

    protected $casts = [
        'percentage' => 'float',
        'base_amount' => 'float',
        'commission_amount' => 'float',
        'level_distance' => 'integer',
    ];

    public function affiliate(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'beneficiary_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'buyer_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(Order::class, 'order_id');
    }
}
