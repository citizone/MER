<?php

namespace Botble\Mer\Models;

use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerPaymentLog extends Model
{
    use HasMerExchangeScope;

    protected $table = 'mer_payment_logs';

    protected $fillable = [
        'exchange_id',
        'transaction_id',
        'action',
        'status',
        'message',
        'request_data',
        'response_data',
        'ip_address',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'request_data' => 'array',
        'response_data' => 'array',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(MerPaymentTransaction::class, 'transaction_id');
    }

    public static function log(
        ?int $transactionId,
        string $action,
        string $status,
        ?string $message = null,
        ?array $requestData = null,
        ?array $responseData = null
    ): void {
        $exchangeId = null;

        if ($transactionId !== null) {
            $exchangeId = MerPaymentTransaction::query()->find($transactionId)?->exchange_id;
        }

        $attributes = [
            'transaction_id' => $transactionId,
            'action' => $action,
            'status' => $status,
            'message' => $message,
            'request_data' => $requestData,
            'response_data' => $responseData,
            'ip_address' => request()->ip(),
        ];

        if (static::tableHasExchangeColumn((new static())->getTable())) {
            $attributes['exchange_id'] = $exchangeId;
        }

        self::create($attributes);
    }
}
