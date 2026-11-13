<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;

class MerAffiliateSetting extends Model
{
    protected $table = 'mer_affiliate_settings';

    protected $fillable = [
        'tenant_id',
        'key',
        'value',
        'description',
        'is_active',
    ];

    protected $casts = [
        'is_active' => 'boolean',
    ];
}
