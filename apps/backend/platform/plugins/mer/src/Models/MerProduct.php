<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class MerProduct extends BaseModel
{
    use SoftDeletes, HasMerExchangeScope;

    protected $table = 'mer_products';

    protected $fillable = [
        'exchange_id',
        'exchange_block_id',
        'exchange_building_id',
        'name',
        'slug',
        'description',
        'content',
        'sku',
        'price',
        'sale_price',
        'last_price_update_at',
        'quantity',
        'status',
        'real_estate_type',
        'width_m',
        'length_m',
        'height_m',
        'area_m2',
        'bedrooms',
        'bathrooms',
        'dining_rooms',
        'direction',
        'amenities',
        'real_estate_attributes',
        'is_featured',
        'category_id',
        'image',
        'image_media_file_id',
        'images',
        'order',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'exchange_block_id' => 'integer',
        'exchange_building_id' => 'integer',
        'price' => 'decimal:2',
        'sale_price' => 'decimal:2',
        'width_m' => 'decimal:2',
        'length_m' => 'decimal:2',
        'height_m' => 'decimal:2',
        'area_m2' => 'decimal:2',
        'bedrooms' => 'integer',
        'bathrooms' => 'integer',
        'dining_rooms' => 'integer',
        'amenities' => 'array',
        'real_estate_attributes' => 'array',
        'last_price_update_at' => 'datetime',
        'quantity' => 'integer',
        'is_featured' => 'boolean',
        'image_media_file_id' => 'integer',
        'images' => 'array',
        'order' => 'integer',
    ];

    public function category(): BelongsTo
    {
        return $this->belongsTo(MerProductCategory::class, 'category_id');
    }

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

    public function activityLogs(): HasMany
    {
        return $this->hasMany(MerProductActivityLog::class, 'product_id');
    }

    public function mediaUsages(): HasMany
    {
        return $this->hasMany(MerMediaUsage::class, 'entity_id')
            ->where('entity_type', MerMediaUsage::ENTITY_MER_PRODUCT);
    }

    public function getFinalPriceAttribute(): float
    {
        return $this->sale_price ?? $this->price;
    }

    public function getDiscountPercentAttribute(): ?float
    {
        if (!$this->sale_price || $this->price <= 0) {
            return null;
        }
        return round((($this->price - $this->sale_price) / $this->price) * 100, 2);
    }

    public function isInStock(): bool
    {
        return $this->quantity > 0;
    }
}
