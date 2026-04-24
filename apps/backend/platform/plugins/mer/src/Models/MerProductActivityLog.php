<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerProductActivityLog extends BaseModel
{
    use HasMerExchangeScope;

    protected $table = 'mer_product_activity_logs';

    protected $fillable = [
        'exchange_id',
        'product_id',
        'action',
        'description',
        'user_type',
        'user_id',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function product(): BelongsTo
    {
        return $this->belongsTo(MerProduct::class, 'product_id');
    }

    public static function log(string $action, int $productId, ?string $description = null): void
    {
        $exchangeId = MerProduct::query()->find($productId)?->exchange_id;

        $attributes = [
            'product_id' => $productId,
            'action' => $action,
            'description' => $description,
            'user_type' => auth()->check() ? get_class(auth()->user()) : null,
            'user_id' => auth()->id(),
        ];

        if (static::tableHasExchangeColumn((new static())->getTable())) {
            $attributes['exchange_id'] = $exchangeId;
        }

        self::create($attributes);
    }
}
