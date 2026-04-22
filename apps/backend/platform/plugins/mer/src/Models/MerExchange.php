<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerExchange extends BaseModel
{
    protected $table = 'mer_exchanges';

    protected $fillable = [
        'name',
        'slug',
        'code',
        'description',
        'status',
        'metadata',
    ];

    protected $casts = [
        'metadata' => 'array',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function customers(): HasMany
    {
        return $this->hasMany(MerCustomer::class, 'exchange_id');
    }

    public function products(): HasMany
    {
        return $this->hasMany(MerProduct::class, 'exchange_id');
    }

    public function orders(): HasMany
    {
        return $this->hasMany(MerOrder::class, 'exchange_id');
    }

    public function blocks(): HasMany
    {
        return $this->hasMany(MerExchangeBlock::class, 'exchange_id');
    }

    public function buildings(): HasMany
    {
        return $this->hasMany(MerExchangeBuilding::class, 'exchange_id');
    }

    public function prices(): HasMany
    {
        return $this->hasMany(MerExchangePrice::class, 'exchange_id');
    }
}
