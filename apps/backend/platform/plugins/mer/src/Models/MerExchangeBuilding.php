<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerExchangeBuilding extends BaseModel
{
    protected $table = 'mer_exchange_buildings';

    protected $fillable = [
        'exchange_id',
        'exchange_block_id',
        'name',
        'code',
        'floors',
        'description',
        'status',
        'metadata',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'exchange_block_id' => 'integer',
        'floors' => 'integer',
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

    public function products(): HasMany
    {
        return $this->hasMany(MerProduct::class, 'exchange_building_id');
    }

    public function prices(): HasMany
    {
        return $this->hasMany(MerExchangePrice::class, 'exchange_building_id');
    }
}
