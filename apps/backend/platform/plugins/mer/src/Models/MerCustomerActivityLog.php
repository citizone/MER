<?php

namespace Botble\Mer\Models;

use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerCustomerActivityLog extends Model
{
    use HasMerExchangeScope;

    protected $table = 'mer_customer_activity_logs';

    public $timestamps = false;

    protected $fillable = [
        'exchange_id',
        'customer_id',
        'action',
        'ip_address',
        'user_agent',
        'description',
        'metadata',
        'created_at',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'metadata' => 'array',
        'created_at' => 'datetime',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'customer_id');
    }

    public static function log(string $action, ?int $customerId = null, ?string $description = null, array $metadata = []): void
    {
        $exchangeId = null;

        if ($customerId !== null) {
            $exchangeId = MerCustomer::query()->find($customerId)?->exchange_id;
        }

        $attributes = [
            'customer_id' => $customerId,
            'action' => $action,
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
            'description' => $description,
            'metadata' => $metadata,
            'created_at' => now(),
        ];

        if (static::tableHasExchangeColumn((new static())->getTable())) {
            $attributes['exchange_id'] = $exchangeId;
        }

        static::create($attributes);
    }

    public static function cleanOldLogs(int $daysToKeep = 90): int
    {
        return static::where('created_at', '<', now()->subDays($daysToKeep))->delete();
    }
}
