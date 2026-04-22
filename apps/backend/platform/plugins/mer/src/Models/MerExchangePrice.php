<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerExchangePrice extends BaseModel
{
    protected $table = 'mer_exchange_prices';

    protected $fillable = [
        'exchange_id',
        'exchange_block_id',
        'exchange_building_id',
        'name',
        'price',
        'currency',
        'effective_from',
        'effective_to',
        'status',
        'metadata',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'exchange_block_id' => 'integer',
        'exchange_building_id' => 'integer',
        'price' => 'decimal:2',
        'effective_from' => 'datetime',
        'effective_to' => 'datetime',
        'metadata' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function block(): BelongsTo
    {
        return $this->belongsTo(MerExchangeBlock::class, 'exchange_block_id');
    }

    public function building(): BelongsTo
    {
        return $this->belongsTo(MerExchangeBuilding::class, 'exchange_building_id');
    }
}
