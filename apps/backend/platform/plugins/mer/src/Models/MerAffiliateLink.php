<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class MerAffiliateLink extends BaseModel
{
    protected $table = 'mer_affiliate_links';

    protected $fillable = [
        'customer_id',
        'name',
        'referral_code',
        'slug',
        'short_code',
        'destination_url',
        'coupon_code',
        'is_active',
        'clicks',
        'conversions',
        'last_clicked_at',
        'metadata',
    ];

    protected $casts = [
        'is_active' => 'boolean',
        'clicks' => 'integer',
        'conversions' => 'integer',
        'last_clicked_at' => 'datetime',
        'metadata' => 'array',
    ];

    public function customer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'customer_id');
    }

    public function commissions(): HasMany
    {
        return $this->hasMany(MerAffiliateCommission::class, 'affiliate_link_id');
    }
}
