<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerAffiliateCommissionRate extends BaseModel
{
    protected $table = 'mer_affiliate_commission_rates';

    protected $fillable = [
        'level',
        'percentage',
        'is_active',
        'description',
    ];

    protected $casts = [
        'level' => 'integer',
        'percentage' => 'decimal:2',
        'is_active' => 'boolean',
    ];
}
