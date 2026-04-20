<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerPaymentTransaction extends Model
{
    protected $table = 'mer_payment_transactions';

    protected $fillable = [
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

    public function logs(): HasMany
    {
        return $this->hasMany(MerPaymentLog::class, 'transaction_id');
    }

    public function isPaid(): bool
    {
        return $this->status === 'completed' || $this->status === 'paid';
    }
}
