<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerOrderLog extends BaseModel
{
    use HasMerExchangeScope;

    protected $table = 'mer_order_logs';

    protected $fillable = [
        'exchange_id',
        'order_id',
        'action',
        'status',
        'message',
        'metadata',
        'ip_address',
        'user_agent',
        'user_id',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'metadata' => 'array',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function order(): BelongsTo
    {
        return $this->belongsTo(MerOrder::class, 'order_id');
    }

    public static function log(?int $orderId, string $action, string $status, string $message, ?array $metadata = null): void
    {
        $exchangeId = null;

        if ($orderId !== null) {
            $exchangeId = MerOrder::query()->find($orderId)?->exchange_id;
        }

        $attributes = [
            'order_id' => $orderId,
            'action' => $action,
            'status' => $status,
            'message' => $message,
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
            'user_id' => auth()->id(),
        ];

        if (static::tableHasExchangeColumn((new static())->getTable())) {
            $attributes['exchange_id'] = $exchangeId;
        }

        self::create($attributes);
    }
}
