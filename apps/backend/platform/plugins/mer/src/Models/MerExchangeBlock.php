<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerExchangeBlock extends BaseModel
{
    protected $table = 'mer_exchange_blocks';

    protected $fillable = [
        'exchange_id',
        'name',
        'code',
        'description',
        'status',
        'metadata',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'metadata' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function buildings(): HasMany
    {
        return $this->hasMany(MerExchangeBuilding::class, 'exchange_block_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(MerProduct::class, 'exchange_block_id');
    }

    public function prices(): HasMany
    {
        return $this->hasMany(MerExchangePrice::class, 'exchange_block_id');
    }
}
