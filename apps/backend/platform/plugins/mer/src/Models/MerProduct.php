<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class MerProduct extends BaseModel
{
    use SoftDeletes;

    protected $table = 'mer_products';

    protected $fillable = [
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
        'is_featured',
        'category_id',
        'image',
        'image_media_file_id',
        'images',
        'order',
    ];

    protected $casts = [
        'price' => 'decimal:2',
        'sale_price' => 'decimal:2',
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
