<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;

class MerAffiliateBadgeRule extends Model
{
    protected $table = 'mer_affiliate_badge_rules';

    protected $fillable = [
        'tenant_id',
        'code',
        'title',
        'description',
        'metric',
        'threshold',
        'priority',
        'is_active',
        'badge_color',
        'badge_icon',
    ];

    protected $casts = [
        'threshold' => 'float',
        'priority' => 'integer',
        'is_active' => 'boolean',
    ];
}
