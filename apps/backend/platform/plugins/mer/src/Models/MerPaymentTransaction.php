<?php

namespace Botble\Mer\Models;

use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerPaymentTransaction extends Model
{
    use HasMerExchangeScope;

    protected $table = 'mer_payment_transactions';

    protected $fillable = [
        'exchange_id',
        'order_code',
        'payment_method_id',
        'amount',
        'currency',
        'status',
        'transaction_id',
        'bank_info',
        'qr_info',
        'metadata',
        'paid_at',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'amount' => 'decimal:2',
        'bank_info' => 'array',
        'qr_info' => 'array',
        'metadata' => 'array',
        'paid_at' => 'datetime',
    ];

    public function paymentMethod(): BelongsTo
    {
        return $this->belongsTo(MerPaymentMethod::class, 'payment_method_id');
    }

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(MerPaymentLog::class, 'transaction_id');
    }

    public function isPaid(): bool
    {
        return $this->status === 'completed' || $this->status === 'paid';
    }
}
