<?php

namespace Botble\Mer\Models;

use Botble\Ecommerce\Models\Customer;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerAffiliateWalletLedger extends Model
{
    protected $table = 'mer_affiliate_wallet_ledger';

    protected $fillable = [
        'tenant_id',
        'customer_id',
        'order_id',
        'payout_id',
        'commission_id',
        'direction',
        'entry_type',
        'amount',
        'balance_before',
        'balance_after',
        'status',
        'note',
    ];

    protected $casts = [
        'amount' => 'float',
        'balance_before' => 'float',
        'balance_after' => 'float',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(Customer::class, 'customer_id');
    }

    public function commission(): BelongsTo
    {
        return $this->belongsTo(MerAffiliateCommission::class, 'commission_id');
    }
}
